// src/risk/risk-management.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entity/user.entity';
import { OrderSide, OrderType } from '../entity/order.entity';
import { CreateOrderDto } from '../orders/dto/createOrder.dto';

@Injectable()
export class RiskManagementService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Performs comprehensive pre-trade risk checks
   * Returns true if order passes all checks, throws exception otherwise
   */
  async validateOrder(userId: string, orderDto: CreateOrderDto, currentMarketPrice: number): Promise<boolean> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    console.log(`User found: ${JSON.stringify(user)}`);

    if (!user) {
      throw new BadRequestException('User not found');
    }

    // 1. Validate order parameters
    this.validateOrderParameters(orderDto);

    // 2. Check user has sufficient balance
    this.checkSufficientBalance(user, orderDto, currentMarketPrice);

    // 3. Check position limits (example: max 10 BTC position)
    this.checkPositionLimits(userId, orderDto);

    // 4. Check price reasonability
    this.checkPriceReasonability(orderDto, currentMarketPrice);

    // 5. Check order size limits
    this.checkOrderSizeLimits(orderDto);

    return true;
  }

  private validateOrderParameters(orderDto: CreateOrderDto): void {
    // Limit orders require price
    if (orderDto.type === OrderType.LIMIT && !orderDto.price) {
      throw new BadRequestException('Limit orders require a price');
    }

    // Stop loss orders require stop price
    if ((orderDto.type === OrderType.STOP_LOSS || orderDto.type === OrderType.STOP_LIMIT) && !orderDto.stopPrice) {
      throw new BadRequestException('Stop orders require a stop price');
    }

    // Stop-limit orders require both price and stop price
    if (orderDto.type === OrderType.STOP_LIMIT && (!orderDto.price || !orderDto.stopPrice)) {
      throw new BadRequestException('Stop-limit orders require both price and stop price');
    }

    // Validate stop price logic
    if (orderDto.stopPrice && orderDto.side === OrderSide.BUY && orderDto.type === OrderType.STOP_LOSS) {
      throw new BadRequestException('Buy stop loss must have stop price above market price');
    }

    if (orderDto.stopPrice && orderDto.side === OrderSide.SELL && orderDto.type === OrderType.STOP_LOSS) {
      throw new BadRequestException('Sell stop loss must have stop price below market price');
    }
  }

  private  checkSufficientBalance(user: User, orderDto: CreateOrderDto, marketPrice: number) {
    const estimatedPrice = orderDto.price || marketPrice;
    const [base, quote] = orderDto.symbol.split('/'); // e.g., BTC/USDT

    if (orderDto.side === OrderSide.BUY) {
      // Buying BTC with USDT
      const requiredBalance = Number(orderDto.quantity) * Number(estimatedPrice);       
      const availableBalance = Number(user.usdtBalance);

      if (availableBalance < requiredBalance) {
        throw new BadRequestException(`Insufficient ${quote} balance. Required: ${requiredBalance}, Available: ${availableBalance}`);
      }
    } else {
      // Selling BTC for USDT
      const requiredBalance = Number(orderDto.quantity);
      const availableBalance = Number(user.btcBalance);

      if (availableBalance < requiredBalance) {
        throw new BadRequestException(`Insufficient ${base} balance. Required: ${requiredBalance}, Available: ${availableBalance}`);
      }
    }
  }

  private checkPositionLimits(userId: string, orderDto: CreateOrderDto) {
    // Example: Maximum position limit per user
    const MAX_ORDER_SIZE = 5;

    if (orderDto.quantity > MAX_ORDER_SIZE) {
      throw new BadRequestException(`Order size exceeds maximum limit of ${MAX_ORDER_SIZE} BTC`);
    }

    // In a real system, you'd query existing positions and check against limits
    // This is a simplified example
  }

  private checkPriceReasonability(orderDto: CreateOrderDto, currentMarketPrice: number): void {
    if (!orderDto.price) return; // Market orders don't have price

    const priceDiffPercentage = Math.abs((Number(orderDto.price) - currentMarketPrice) / currentMarketPrice) * 100;

    // Reject orders with price more than 20% away from market (possible fat finger)
    if (priceDiffPercentage > 20) {
      throw new BadRequestException(`Order price ${orderDto.price} is too far from market price ${currentMarketPrice}. Difference: ${priceDiffPercentage.toFixed(2)}%`);
    }
  }

  private checkOrderSizeLimits(orderDto: CreateOrderDto): void {
    const MIN_ORDER_SIZE = 0.0001; // Minimum 0.0001 BTC
    const MAX_ORDER_SIZE = 100; // Maximum 100 BTC

    if (orderDto.quantity < MIN_ORDER_SIZE) {
      throw new BadRequestException(`Order quantity must be at least ${MIN_ORDER_SIZE} BTC`);
    }

    if (orderDto.quantity > MAX_ORDER_SIZE) {
      throw new BadRequestException(`Order quantity cannot exceed ${MAX_ORDER_SIZE} BTC`);
    }
  }
}
