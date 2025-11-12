// src/orders/orders.service.ts
import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Order, OrderStatus } from "../entity/order.entity";
import { CreateOrderDto } from "./dto/createOrder.dto";
import { RiskManagementService } from "../risk/risk-management.service";
import { MatchingEngineService } from "../matching-engine/matching-engine.service";

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly riskService: RiskManagementService,
    private readonly matchingEngine: MatchingEngineService,
  ) {}

  /**
   * Create and process a new order
   * This is the main entry point for order submission
   */
  async createOrder(userId: string, createOrderDto: CreateOrderDto): Promise<Order> {
    this.logger.log(`New order request from user ${userId}: ${JSON.stringify(createOrderDto)}`);

    // Step 1: Get current market price for risk checks
    const currentMarketPrice =  this.getCurrentMarketPrice(createOrderDto.symbol);
    console.log(`Current market price for ${createOrderDto.symbol}: ${currentMarketPrice}`);

    // Step 2: Pre-trade risk validation
    await this.riskService.validateOrder(userId, createOrderDto, currentMarketPrice);

    // Step 3: Create order entity
    const order = this.orderRepository.create({
      ...createOrderDto,
      userId,
      status: OrderStatus.PENDING,
      filledQuantity: 0,
    });
    console.log(`Order created: ${JSON.stringify(order)}`);

    await this.orderRepository.save(order);

    // Step 4: Send to matching engine
    try {
      const processedOrder = await this.matchingEngine.processOrder(order);
      console.log(`Order processed: ${JSON.stringify(processedOrder)}`);
      return processedOrder;
    } catch (error: any) {
      this.logger.error(`Order processing failed: ${error?.message}`);
      order.status = OrderStatus.REJECTED;
      await this.orderRepository.save(order);
      throw error;
    }
  }

  /**
   * Get user's orders
   */
  async getUserOrders(userId: string, status?: OrderStatus): Promise<Order[]> {
    const where: any = { userId };
    if (status) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      where["status"] = status;
    }

    return this.orderRepository.find({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      where,
      order: { createdAt: "DESC" },
    });
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId: string, userId: string): Promise<Order> {
    return this.matchingEngine.cancelOrder(orderId, userId);
  }

  /**
   * Get current market price for a symbol
   * In production, this would come from Redis cache or market data service
   */
private getCurrentMarketPrice(symbol: string): number {
  const prices: Record<string, number> = {
    "BTC/USDT": 50000,
    "ETH/USDT": 3000,
  };

  return prices[symbol] ?? 0;
}
}
