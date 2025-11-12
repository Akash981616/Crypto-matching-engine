// src/orders/orders.controller.ts
import { Controller, Post, Get, Delete, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiParam, ApiBody } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/createOrder.dto';
import { OrderStatus } from '../entity/order.entity';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new order',
    description: 'Submit a new order to the exchange. The order will go through risk validation before being sent to the matching engine.',
  })
  @ApiQuery({
    name: 'userId',
    required: true,
    description: 'User ID placing the order',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiBody({ type: CreateOrderDto })
  @ApiResponse({
    status: 201,
    description: 'Order created successfully',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        userId: '96e2b753-ad35-493d-bcab-3ae2e5de0be6',
        symbol: 'BTC/USDT',
        side: 'BUY',
        type: 'LIMIT',
        status: 'OPEN',
        quantity: 0.1,
        filledQuantity: 0,
        price: 50000,
        timeInForce: 'GTC',
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid order parameters or insufficient balance' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async createOrder(@Body() createOrderDto: CreateOrderDto, @Query('userId') userId: string) {
    return this.ordersService.createOrder(userId, createOrderDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get user orders',
    description: 'Retrieve all orders for a specific user, optionally filtered by status',
  })
  @ApiQuery({
    name: 'userId',
    required: true,
    description: 'User ID to fetch orders for',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: OrderStatus,
    description: 'Filter orders by status',
    example: OrderStatus.OPEN,
  })
  @ApiResponse({
    status: 200,
    description: 'List of orders',
    schema: {
      example: [
        {
          id: '123e4567-e89b-12d3-a456-426614174000',
          userId: '550e8400-e29b-41d4-a716-446655440001',
          symbol: 'BTC/USDT',
          side: 'BUY',
          type: 'LIMIT',
          status: 'OPEN',
          quantity: 0.1,
          filledQuantity: 0,
          price: 50000,
          createdAt: '2024-01-01T00:00:00.000Z',
        },
      ],
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid parameters' })
  async getUserOrders(@Query('userId') userId: string, @Query('status') status?: OrderStatus) {
    return this.ordersService.getUserOrders(userId, status);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel an order',
    description: 'Cancel an open or partially filled order. Filled orders cannot be cancelled.',
  })
  @ApiParam({
    name: 'id',
    description: 'Order ID to cancel',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiQuery({
    name: 'userId',
    required: true,
    description: 'User ID who owns the order',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Order cancelled successfully',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        status: 'CANCELLED',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Order not found or cannot be cancelled' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async cancelOrder(@Param('id') orderId: string, @Query('userId') userId: string) {
    return this.ordersService.cancelOrder(orderId, userId);
  }
}
