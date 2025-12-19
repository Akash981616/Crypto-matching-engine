// src/matching-engine/matching-engine.service.ts
import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, DataSource } from "typeorm";
import { Order, OrderStatus, OrderType, OrderSide, TimeInForce } from "../entity/order.entity";
import { Trade } from "../entity/trade.entity";
import { User } from "../entity/user.entity";
import { OrderBook } from "./order-book";

interface TradeResult {
  trade: Trade;
  buyOrder: Order;
  sellOrder: Order;
}

@Injectable()
export class MatchingEngineService {
  private readonly logger = new Logger(MatchingEngineService.name);
  private readonly orderBooks: Map<string, OrderBook> = new Map();
  private readonly MAKER_FEE = 0.001; // 0.1%
  private readonly TAKER_FEE = 0.002; // 0.2%

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(Trade)
    private readonly tradeRepository: Repository<Trade>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
  ) {
    // Initialize order books for supported symbols
    this.orderBooks.set("BTC/USDT", new OrderBook("BTC/USDT"));
    this.orderBooks.set("ETH/USDT", new OrderBook("ETH/USDT"));
  }

  /**
   * Main entry point: Process incoming order
   */
  async processOrder(order: Order): Promise<Order> {
    this.logger.log(`Processing order ${order.id}: ${order.side} ${order.quantity} ${order.symbol} @ ${order.price || "MARKET"}`);

    const orderBook = this.orderBooks.get(order.symbol);
    if (!orderBook) {
      throw new Error(`Order book not found for symbol ${order.symbol}`);
    }

    // Handle different order types
    switch (order.type) {
      case OrderType.MARKET:
        return await this.processMarketOrder(order, orderBook);

      case OrderType.LIMIT:
        return await this.processLimitOrder(order, orderBook);

      case OrderType.STOP_LOSS:
      case OrderType.STOP_LIMIT:
      case OrderType.TAKE_PROFIT:
        return await this.processStopOrder(order, orderBook);

      default:
        throw new Error(`Unsupported order type: ${String(order.type)}`);
    }
  }

  /**
   * Process market order: execute immediately at best available price
   */
  private async processMarketOrder(order: Order, orderBook: OrderBook): Promise<Order> {
    order.status = OrderStatus.OPEN;
    await this.orderRepository.save(order);

    let remainingQuantity = Number(order.quantity);
    const trades: TradeResult[] = [];

    // Keep matching until order is filled or no more liquidity
    while (remainingQuantity > 0) {
      const matchingOrder = orderBook.getMatchingOrder(order.side);
      console.log("Filling_the_order", orderBook);

      if (!matchingOrder) {
        // No liquidity available
        if (order.timeInForce === TimeInForce.IOC || order.timeInForce === TimeInForce.FOK) {
          // Cancel unfilled portion
          order.status = OrderStatus.CANCELLED;
          await this.orderRepository.save(order);
          break;
        }
        // For GTC, this shouldn't happen with market orders, but handle gracefully
        break;
      }

      // Execute trade
      const tradeResult = await this.executeTrade(order, matchingOrder, orderBook);

      this.logger.debug("tradeResult", tradeResult);

      trades.push(tradeResult);

      remainingQuantity -= Number(tradeResult.trade.quantity);

      // Update filled quantity
      order.filledQuantity = Number(order.quantity) - remainingQuantity;

      if (remainingQuantity <= 0) {
        order.status = OrderStatus.FILLED;
      } else {
        order.status = OrderStatus.PARTIALLY_FILLED;
      }
    }

    await this.orderRepository.save(order);

    // Display order book after processing
    orderBook.displayOrderBook(10);

    // Broadcast market data updates
    this.broadcastMarketData(order.symbol, orderBook, trades);

    return order;
  }

  /**
   * Process limit order: match if possible, otherwise add to order book
   */
  private async processLimitOrder(order: Order, orderBook: OrderBook): Promise<Order> {
    order.status = OrderStatus.OPEN;
    await this.orderRepository.save(order);

    let remainingQuantity = Number(order.quantity);
    const trades: TradeResult[] = [];

    // Try to match with existing orders
    while (remainingQuantity > 0) {
      const matchingOrder = orderBook.getMatchingOrder(order.side, Number(order.price));

      if (!matchingOrder) {
        break; // No matching orders, will add to book
      }

      // Execute trade
      const tradeResult = await this.executeTrade(order, matchingOrder, orderBook);
      trades.push(tradeResult);

      remainingQuantity -= Number(tradeResult.trade.quantity);
      order.filledQuantity = Number(order.quantity) - remainingQuantity;
    }

    if (remainingQuantity <= 0) {
      order.status = OrderStatus.FILLED;
    } else if (Number(order.filledQuantity) > 0) {
      order.status = OrderStatus.PARTIALLY_FILLED;
      // Add remaining quantity to order book
      orderBook.addOrder(order);
    } else {
      // No fill yet, add to order book
      orderBook.addOrder(order);
    }

    await this.orderRepository.save(order);

    // Display order book after processing
    orderBook.displayOrderBook(10);

    // Broadcast updates
    this.broadcastMarketData(order.symbol, orderBook, trades);

    return order;
  }

  /**
   * Process stop order: add to watch list, trigger when price reached
   */
  private async processStopOrder(order: Order, orderBook: OrderBook): Promise<Order> {
    order.status = OrderStatus.PENDING;
    await this.orderRepository.save(order);

    // Add to pending stop orders
    orderBook.addPendingStop(order);

    this.logger.log(`Stop order ${order.id} added to watch list at ${order.stopPrice}`);

    return order;
  }

  /**
   * Execute a trade between two matching orders
   * This is wrapped in a database transaction to ensure atomicity
   */
  private async executeTrade(takerOrder: Order, makerOrder: Order, orderBook: OrderBook): Promise<TradeResult> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      console.log("takeOrder", { takerOrder }, "makerOrder", { makerOrder }, "orderBook", { orderBook });
      // Determine trade quantity (minimum of both orders' remaining quantities)
      const takerRemaining = Number(takerOrder.quantity) - Number(takerOrder.filledQuantity);
      this.logger.debug("takerRemaining", takerRemaining);
      const makerRemaining = Number(makerOrder.quantity) - Number(makerOrder.filledQuantity);
      this.logger.debug("makerRemaining", makerRemaining);

      const tradeQuantity = Math.min(takerRemaining, makerRemaining);

      this.logger.debug("tradeQuantity", tradeQuantity);

      // Trade price is always the maker's price (price-time priority)
      const tradePrice = Number(makerOrder.price);
      this.logger.debug("tradePrice", tradePrice);

      // Determine buyer and seller
      const isTakerBuyer = takerOrder.side === OrderSide.BUY;
      this.logger.debug("isTakerBuyer", isTakerBuyer);

      const buyOrder = isTakerBuyer ? takerOrder : makerOrder;
      this.logger.debug("buyOrder", buyOrder);

      const sellOrder = isTakerBuyer ? makerOrder : takerOrder;
      this.logger.debug("sellOrder", sellOrder);

      // Calculate fees
      const tradeValue = tradeQuantity * tradePrice;
      this.logger.debug("tradeValue", tradeValue);

      const takerFee = tradeValue * this.TAKER_FEE;
      this.logger.debug("takerFee", takerFee);

      const makerFee = tradeValue * this.MAKER_FEE;
      this.logger.debug("makerFee", makerFee);

      // Create trade record
      const trade = this.tradeRepository.create({
        symbol: takerOrder.symbol,
        buyOrderId: buyOrder.id,
        sellOrderId: sellOrder.id,
        buyerId: buyOrder.userId,
        sellerId: sellOrder.userId,
        price: tradePrice,
        quantity: tradeQuantity,
        buyerFee: isTakerBuyer ? takerFee : makerFee,
        sellerFee: isTakerBuyer ? makerFee : takerFee,
      });
      this.logger.debug("trade", trade);
      await queryRunner.manager.save(trade);

      // Update orders
      takerOrder.filledQuantity = Number(takerOrder.filledQuantity) + tradeQuantity;

      makerOrder.filledQuantity = Number(makerOrder.filledQuantity) + tradeQuantity;

      console.log("takeOrder", { takerOrder }, "makerOrder", { makerOrder }, "orderBook", { orderBook });

      if (Number(takerOrder.filledQuantity) >= Number(takerOrder.quantity)) {
        takerOrder.status = OrderStatus.FILLED;
      } else {
        takerOrder.status = OrderStatus.PARTIALLY_FILLED;
      }

      if (Number(makerOrder.filledQuantity) >= Number(makerOrder.quantity)) {
        makerOrder.status = OrderStatus.FILLED;
        // Remove from order book
        orderBook.removeOrder(makerOrder.id);
      } else {
        makerOrder.status = OrderStatus.PARTIALLY_FILLED;
      }
      console.log("takeOrder", { takerOrder }, "makerOrder", { makerOrder }, "orderBook", { orderBook });

      await queryRunner.manager.save(Order, [takerOrder, makerOrder]);

      // Update user balances
      const buyer = await queryRunner.manager.findOne(User, { where: { id: buyOrder.userId } });

      const seller = await queryRunner.manager.findOne(User, { where: { id: sellOrder.userId } });

      if (!buyer || !seller) {
        throw new Error("User not found");
      }

      // Buyer: receives BTC, pays USDT + fee
      buyer.btcBalance = Number(buyer.btcBalance) + tradeQuantity;
      buyer.usdtBalance = Number(buyer.usdtBalance) - tradeValue - (isTakerBuyer ? takerFee : makerFee);

      // Seller: pays BTC, receives USDT - fee
      seller.btcBalance = Number(seller.btcBalance) - tradeQuantity;
      seller.usdtBalance = Number(seller.usdtBalance) + tradeValue - (isTakerBuyer ? makerFee : takerFee);

      await queryRunner.manager.save(User, [buyer, seller]);

      // Commit transaction
      await queryRunner.commitTransaction();

      this.logger.log(`Trade executed: ${tradeQuantity} ${takerOrder.symbol} @ ${tradePrice}`);

      return { trade, buyOrder, sellOrder };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      this.logger.error(`Trade execution failed: ${errorMessage}`);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Check and trigger pending stop orders
   * Should be called periodically or on every price update
   */
  async checkStopOrders(symbol: string, currentPrice: number): Promise<void> {
    const orderBook = this.orderBooks.get(symbol);
    if (!orderBook) return;

    const triggeredOrders = orderBook.checkStopOrders(currentPrice);

    for (const order of triggeredOrders) {
      this.logger.log(`Stop order ${order.id} triggered at ${currentPrice}`);

      // Convert to market or limit order based on type
      if (order.type === OrderType.STOP_LOSS) {
        order.type = OrderType.MARKET;
        order.price = null;
      } else if (order.type === OrderType.STOP_LIMIT) {
        order.type = OrderType.LIMIT;
        // Price is already set
      } else if (order.type === OrderType.TAKE_PROFIT) {
        order.type = OrderType.LIMIT;
        // Price is already set
      }

      await this.orderRepository.save(order);

      // Process the triggered order
      await this.processOrder(order);
    }
  }

  /**
   * Cancel an open order
   */
  async cancelOrder(orderId: string, userId: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id: orderId, userId },
    });

    if (!order) {
      throw new Error("Order not found");
    }

    if (order.status === OrderStatus.FILLED) {
      throw new Error("Cannot cancel filled order");
    }

    const orderBook = this.orderBooks.get(order.symbol);
    if (orderBook) {
      orderBook.removeOrder(orderId);
    }

    order.status = OrderStatus.CANCELLED;
    await this.orderRepository.save(order);

    this.logger.log(`Order ${orderId} cancelled`);

    return order;
  }

  /**
   * Get order book depth for a symbol
   */
  getOrderBookDepth(symbol: string, levels: number = 10) {
    const orderBook = this.orderBooks.get(symbol);
    if (!orderBook) {
      throw new Error(`Order book not found for ${symbol}`);
    }

    return orderBook.getDepth(levels);
  }

  /**
   * Broadcast market data updates via WebSocket
   * In production, this would use Redis pub/sub or a message queue
   */
  private broadcastMarketData(symbol: string, orderBook: OrderBook, trades: TradeResult[]): void {
    // This would be handled by a separate WebSocket gateway service
    // For now, just log
    this.logger.log(`Broadcasting updates for ${symbol}: ${trades.length} trades`);
  }
}
