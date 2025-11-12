// src/orders/dto/order-response.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderSide, OrderType, OrderStatus, TimeInForce } from '../../entity/order.entity';

export class OrderResponseDto {
  @ApiProperty({
    description: 'Order unique identifier',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'User ID who placed the order',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  userId: string;

  @ApiProperty({
    description: 'Trading pair symbol',
    example: 'BTC/USDT',
  })
  symbol: string;

  @ApiProperty({
    description: 'Order side',
    enum: OrderSide,
    example: OrderSide.BUY,
  })
  side: OrderSide;

  @ApiProperty({
    description: 'Order type',
    enum: OrderType,
    example: OrderType.LIMIT,
  })
  type: OrderType;

  @ApiProperty({
    description: 'Order status',
    enum: OrderStatus,
    example: OrderStatus.OPEN,
  })
  status: OrderStatus;

  @ApiProperty({
    description: 'Total order quantity',
    example: 0.1,
  })
  quantity: number;

  @ApiProperty({
    description: 'Filled quantity',
    example: 0.05,
  })
  filledQuantity: number;

  @ApiPropertyOptional({
    description: 'Order price (null for market orders)',
    example: 50000,
  })
  price?: number | null;

  @ApiPropertyOptional({
    description: 'Stop price for stop orders',
    example: 48000,
  })
  stopPrice?: number | null;

  @ApiPropertyOptional({
    description: 'Average fill price',
    example: 50050,
  })
  averageFillPrice?: number | null;

  @ApiProperty({
    description: 'Time in force policy',
    enum: TimeInForce,
    example: TimeInForce.GTC,
  })
  timeInForce: TimeInForce;

  @ApiProperty({
    description: 'Order creation timestamp',
    example: '2024-01-01T00:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Order last update timestamp',
    example: '2024-01-01T00:00:00.000Z',
  })
  updatedAt: Date;
}
