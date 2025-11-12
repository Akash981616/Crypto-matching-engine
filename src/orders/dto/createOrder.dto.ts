// src/orders/dto/create-order.dto.ts
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderSide, OrderType, TimeInForce } from 'src/entity/order.entity';

export class CreateOrderDto {
  @ApiProperty({
    description: 'Trading pair symbol',
    example: 'BTC/USDT',
    enum: ['BTC/USDT', 'ETH/USDT'],
  })
  @IsString()
  @IsNotEmpty()
  symbol: string;

  @ApiProperty({
    description: 'Order side (buy or sell)',
    enum: OrderSide,
    example: OrderSide.BUY,
  })
  @IsEnum(OrderSide)
  side: OrderSide;

  @ApiProperty({
    description: 'Order type',
    enum: OrderType,
    example: OrderType.LIMIT,
  })
  @IsEnum(OrderType)
  type: OrderType;

  @ApiProperty({
    description: 'Order quantity in base currency',
    example: 0.1,
    minimum: 0.00000001,
  })
  @IsNumber()
  @IsPositive()
  @Min(0.00000001)
  quantity: number;

  @ApiPropertyOptional({
    description: 'Limit price (required for LIMIT orders)',
    example: 50000,
    minimum: 0,
  })
  @IsNumber()
  @IsPositive()
  @IsOptional()
  price?: number;

  @ApiPropertyOptional({
    description: 'Stop price (required for STOP_LOSS and STOP_LIMIT orders)',
    example: 48000,
    minimum: 0,
  })
  @IsNumber()
  @IsPositive()
  @IsOptional()
  stopPrice?: number;

  @ApiPropertyOptional({
    description: 'Time in force policy',
    enum: TimeInForce,
    example: TimeInForce.GTC,
    default: TimeInForce.GTC,
  })
  @IsEnum(TimeInForce)
  @IsOptional()
  timeInForce?: TimeInForce = TimeInForce.GTC;
}
