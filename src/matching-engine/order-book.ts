// src/matching-engine/order-book.ts

import { OrderSide, Order } from "src/entity/order.entity";
import { Logger } from "@nestjs/common";

/**
 * Represents a single price level in the order book
 * Contains a FIFO queue of orders at this price
 */
class PriceLevel {
  private readonly logger = new Logger("PriceLevel");
  price: number;
  orders: Order[] = [];
  totalQuantity: number = 0;

  constructor(price: number) {
    this.price = price;
    this.logger.debug(`New PriceLevel created at price: ${price}`);
  }

  addOrder(order: Order): void {
    this.logger.debug(`Adding order ${order.id} to price level ${this.price}`);
    this.orders.push(order);
    this.totalQuantity += Number(order.quantity) - Number(order.filledQuantity);
    this.logger.debug(`Order ${order.id} added. New quantity at ${this.price}: ${this.totalQuantity}`);
  }

  removeOrder(orderId: string): boolean {
    this.logger.debug(`Attempting to remove order ${orderId} from price level ${this.price}`);
    const index = this.orders.findIndex((o) => o.id === orderId);
    if (index !== -1) {
      const removedOrder = this.orders.splice(index, 1)[0];
      this.totalQuantity -= Number(removedOrder.quantity) - Number(removedOrder.filledQuantity);
      this.logger.debug(`Order ${orderId} removed. Remaining quantity at ${this.price}: ${this.totalQuantity}`);
      return true;
    }
    this.logger.warn(`Order ${orderId} not found in price level ${this.price}`);
    return false;
  }

  getFirstOrder(): Order | undefined {
    const order = this.orders[0];
    this.logger.debug(`Getting first order at price ${this.price}: ${order?.id || "none"}`);
    return order;
  }

  isEmpty(): boolean {
    const empty = this.orders.length === 0;
    if (empty) {
      this.logger.debug(`Price level ${this.price} is now empty`);
    }
    return empty;
  }
}

/**
 * In-memory order book using TreeMap for O(log n) operations
 * Maintains buy and sell sides with price-time priority
 */
export class OrderBook {
  private readonly logger = new Logger("OrderBook");
  symbol: string;

  // Buy side: sorted descending (highest price first)
  private buySide: Map<number, PriceLevel> = new Map();

  // Sell side: sorted ascending (lowest price first)
  private sellSide: Map<number, PriceLevel> = new Map();

  // Quick order lookup: O(1)
  private readonly orderIndex: Map<string, { side: OrderSide; price: number }> = new Map();

  // Stop orders waiting to be triggered
  private pendingStops: Order[] = [];

  constructor(symbol: string) {
    this.symbol = symbol;
    this.logger.log(`New OrderBook created for symbol: ${symbol}`);
  }

  /**
   * Add order to the appropriate side of the order book
   */
  addOrder(order: Order): void {
    this.logger.log(`Adding order ${order.id} [${order.side} ${order.quantity}@${order.price || "MARKET"}]`);
    const price = Number(order.price);
    const side = order.side === OrderSide.BUY ? this.buySide : this.sellSide;

    if (!side.has(price)) {
      this.logger.debug(`Creating new price level at ${price} for ${order.side} side`);
      side.set(price, new PriceLevel(price));
    }

    const priceLevel = side.get(price);
    if (priceLevel) {
      priceLevel.addOrder(order);
    }
    this.orderIndex.set(order.id, { side: order.side, price });
    this.logger.debug(`Order ${order.id} added to order book`);

    // Sort to maintain price-time priority
    this.sortSide(order.side);
  }

  /**
   * Remove order from the order book
   */
  removeOrder(orderId: string): boolean {
    this.logger.debug(`Attempting to remove order ${orderId}`);
    const orderInfo = this.orderIndex.get(orderId);
    if (!orderInfo) {
      this.logger.warn(`Order ${orderId} not found in order index`);
      return false;
    }

    const side = orderInfo.side === OrderSide.BUY ? this.buySide : this.sellSide;
    const priceLevel = side.get(orderInfo.price);

    if (priceLevel?.removeOrder(orderId)) {
      if (priceLevel.isEmpty()) {
        side.delete(orderInfo.price);
        this.logger.debug(`Price level ${orderInfo.price} removed from ${orderInfo.side} side as it's now empty`);
      }
      this.orderIndex.delete(orderId);
      this.logger.log(`Order ${orderId} successfully removed from order book`);
      return true;
    }

    this.logger.warn(`Failed to remove order ${orderId} from price level`);
    return false;
  }

  /**
   * Get best bid (highest buy price)
   */
  getBestBid(): number | null {
    const bestBid = this.buySide.size > 0 ? Array.from(this.buySide.keys())[0] : null;
    this.logger.debug(`Best bid: ${bestBid}`);
    return bestBid;
  }

  /**
   * Get best ask (lowest sell price)
   */
  getBestAsk(): number | null {
    const bestAsk = this.sellSide.size > 0 ? Array.from(this.sellSide.keys())[0] : null;
    this.logger.debug(`Best ask: ${bestAsk}`);
    return bestAsk;
  }

  /**
   * Get spread (difference between best bid and ask)
   */
  getSpread(): number | null {
    const bestBid = this.getBestBid();
    const bestAsk = this.getBestAsk();

    if (bestBid === null || bestAsk === null) {
      this.logger.debug("Spread cannot be calculated - missing one or both sides");
      return null;
    }

    const spread = bestAsk - bestBid;
    this.logger.debug(`Current spread: ${spread} (${bestBid} - ${bestAsk})`);
    return spread;
  }

  /**
   * Get first order from the opposite side that can match
   */
  getMatchingOrder(side: OrderSide, price?: number): Order | undefined {
    this.logger.debug(`Finding matching order for ${side} side at price: ${price || "MARKET"}`);
    const oppositeSide = side === OrderSide.BUY ? this.sellSide : this.buySide;
    //  this.logger.debug(`Opposite side: ${oppositeSide.keys().to}`);

    oppositeSide?.forEach((priceLevel) => {
      this.logger.debug(`Price level: ${priceLevel.price}, Total quantity: ${priceLevel.totalQuantity}`);
    });

    if (oppositeSide.size === 0) {
      this.logger.debug("No orders on the opposite side");
      return undefined;
    }

    const bestPrice = Array.from(oppositeSide.keys())[0];
    this.logger.debug(`Best price on opposite side: ${bestPrice}`);
    const priceLevel = oppositeSide.get(bestPrice);
    this.logger.debug(`Price level: ${priceLevel?.price}, Total quantity: ${priceLevel?.totalQuantity}`);

    if (!priceLevel) {
      this.logger.warn(`Price level ${bestPrice} not found in ${side === OrderSide.BUY ? "sell" : "buy"} side`);
      return undefined;
    }

    // For market orders, always return the best price
    if (!price) {
      this.logger.debug(`Market order found matching at best ${side === OrderSide.BUY ? "ask" : "bid"} price: ${bestPrice}`);
      return priceLevel.getFirstOrder();
    }

    // For limit orders, check if price matches
    if (side === OrderSide.BUY && bestPrice <= price) {
      this.logger.debug(`Limit buy order matches ask price: ${bestPrice} <= ${price}`);
      return priceLevel.getFirstOrder();
    }

    if (side === OrderSide.SELL && bestPrice >= price) {
      this.logger.debug(`Limit sell order matches bid price: ${bestPrice} >= ${price}`);
      return priceLevel.getFirstOrder();
    }

    this.logger.debug(`No matching order found for ${side} at price ${price}`);
    return undefined;
  }

  /**
   * Add stop order to pending list
   */
  addPendingStop(order: Order): void {
    this.logger.log(`Adding pending stop order ${order.id} [${order.side} ${order.quantity}@${order.stopPrice}]`);
    this.pendingStops.push(order);
    this.logger.debug(`Total pending stop orders: ${this.pendingStops.length}`);
  }

  /**
   * Check and trigger stop orders based on current market price
   */
  checkStopOrders(currentPrice: number): Order[] {
    this.logger.debug(`Checking stop orders at price: ${currentPrice}`);
    const triggeredOrders: Order[] = [];
    const initialCount = this.pendingStops.length;

    this.pendingStops = this.pendingStops.filter((order) => {
      const stopPrice = Number(order.stopPrice);

      const isBuyTriggered = order.side === OrderSide.BUY && currentPrice >= stopPrice;
      const isSellTriggered = order.side === OrderSide.SELL && currentPrice <= stopPrice;
      const triggered = isBuyTriggered || isSellTriggered;

      if (triggered) {
        this.logger.log(`Stop order ${order.id} triggered at price ${currentPrice} (stop: ${stopPrice})`);
        triggeredOrders.push(order);
        return false; // Remove from pending
      }

      return true; // Keep in pending
    });

    if (triggeredOrders.length > 0) {
      this.logger.log(`Triggered ${triggeredOrders.length} stop orders, ${this.pendingStops.length} remaining`);
    } else if (initialCount > 0) {
      this.logger.debug(`No stop orders triggered at price ${currentPrice}, ${initialCount} still pending`);
    }

    return triggeredOrders;
  }

  /**
   * Sort order book sides to maintain price priority
   */
  private sortSide(side: OrderSide): void {
    const sideName = side === OrderSide.BUY ? "BUY" : "SELL";
    this.logger.debug(`Sorting ${sideName} side`);

    if (side === OrderSide.BUY) {
      // Buy side: descending order (highest price first)
      this.buySide = new Map([...this.buySide.entries()].sort((a, b) => b[0] - a[0]));
      this.logger.debug(`Sorted BUY side: ${Array.from(this.buySide.keys()).join(", ")}`);
    } else {
      // Sell side: ascending order (lowest price first)
      this.sellSide = new Map([...this.sellSide.entries()].sort((a, b) => a[0] - b[0]));
      this.logger.debug(`Sorted SELL side: ${Array.from(this.sellSide.keys()).join(", ")}`);
    }
  }

  /**
   * Get order book depth for market data
   */
  getDepth(levels: number = 10): { bids: [number, number][]; asks: [number, number][] } {
    this.logger.debug(`Getting market depth with ${levels} levels`);

    const bids = Array.from(this.buySide.entries())
      .slice(0, levels)
      .map(([price, level]) => [price, level.totalQuantity] as [number, number]);

    const asks = Array.from(this.sellSide.entries())
      .slice(0, levels)
      .map(([price, level]) => [price, level.totalQuantity] as [number, number]);

    this.logger.debug(`Market depth - Bids: ${bids.length} levels, Asks: ${asks.length} levels`);
    if (bids.length > 0) this.logger.debug(`Best bid: ${bids[0][0]}@${bids[0][1]}`);
    if (asks.length > 0) this.logger.debug(`Best ask: ${asks[0][0]}@${asks[0][1]}`);

    return { bids, asks };
  }

  /**
   * Display full order book in a formatted way (like crypto exchanges)
   */
  displayOrderBook(levels: number = 10): void {
    const { bids, asks } = this.getDepth(levels);

    // Calculate spread
    const bestBid = this.getBestBid();
    const bestAsk = this.getBestAsk();
    const spread = bestBid && bestAsk ? (bestAsk - bestBid).toFixed(2) : "N/A";
    const spreadPercent = bestBid && bestAsk ? (((bestAsk - bestBid) / bestBid) * 100).toFixed(3) : "N/A";

    // Build the order book display
    const separator = "═".repeat(70);
    const lines: string[] = [];

    lines.push("");
    lines.push(separator);
    lines.push(`📊 ORDER BOOK: ${this.symbol}`);
    lines.push(separator);
    lines.push(`Spread: ${spread} (${spreadPercent}%)`);
    lines.push(separator);
    lines.push("");

    // Header
    lines.push("  ASKS (Sell Orders)                    BIDS (Buy Orders)");
    lines.push("  Price      │ Quantity  │ Total        Price      │ Quantity  │ Total");
    lines.push("─".repeat(70));

    // Display asks in reverse order (highest to lowest)
    const reversedAsks = [...asks].reverse();
    const maxRows = Math.max(reversedAsks.length, bids.length);

    for (let i = 0; i < maxRows; i++) {
      const ask = reversedAsks[i];
      const bid = bids[i];

      let line = "";

      // Ask side (left)
      if (ask) {
        const [price, qty] = ask;
        const total = (price * qty).toFixed(2);
        line += `🔴 ${price.toFixed(2).padStart(9)} │ ${qty.toFixed(4).padStart(9)} │ ${total.padStart(10)}`;
      } else {
        line += " ".repeat(38);
      }

      line += "    ";

      // Bid side (right)
      if (bid) {
        const [price, qty] = bid;
        const total = (price * qty).toFixed(2);
        line += `🟢 ${price.toFixed(2).padStart(9)} │ ${qty.toFixed(4).padStart(9)} │ ${total.padStart(10)}`;
      }

      lines.push(line);
    }

    lines.push("─".repeat(70));

    // Summary statistics
    const totalBidVolume = bids.reduce((sum, [price, qty]) => sum + price * qty, 0);
    const totalAskVolume = asks.reduce((sum, [price, qty]) => sum + price * qty, 0);
    const totalBidQty = bids.reduce((sum, [, qty]) => sum + qty, 0);
    const totalAskQty = asks.reduce((sum, [, qty]) => sum + qty, 0);

    lines.push("");
    lines.push(`📈 Total Bid Volume: ${totalBidVolume.toFixed(2)} USDT (${totalBidQty.toFixed(4)} BTC)`);
    lines.push(`📉 Total Ask Volume: ${totalAskVolume.toFixed(2)} USDT (${totalAskQty.toFixed(4)} BTC)`);
    lines.push(`⚖️  Bid/Ask Ratio: ${totalBidVolume > 0 ? (totalBidVolume / (totalAskVolume || 1)).toFixed(2) : "N/A"}`);
    lines.push(separator);
    lines.push("");

    // Log the entire order book as a single message
    this.logger.log("\n" + lines.join("\n"));
  }
}
