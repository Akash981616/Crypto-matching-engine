// src/common/swagger-examples.ts

export const SwaggerExamples = {
  orders: {
    limitBuyOrder: {
      symbol: 'BTC/USDT',
      side: 'BUY',
      type: 'LIMIT',
      quantity: 0.1,
      price: 49000,
      timeInForce: 'GTC',
    },
    limitSellOrder: {
      symbol: 'BTC/USDT',
      side: 'SELL',
      type: 'LIMIT',
      quantity: 0.05,
      price: 51000,
      timeInForce: 'GTC',
    },
    marketBuyOrder: {
      symbol: 'BTC/USDT',
      side: 'BUY',
      type: 'MARKET',
      quantity: 0.01,
      timeInForce: 'IOC',
    },
    stopLossOrder: {
      symbol: 'BTC/USDT',
      side: 'SELL',
      type: 'STOP_LOSS',
      quantity: 0.1,
      stopPrice: 48000,
      timeInForce: 'GTC',
    },
    stopLimitOrder: {
      symbol: 'BTC/USDT',
      side: 'BUY',
      type: 'STOP_LIMIT',
      quantity: 0.1,
      price: 52000,
      stopPrice: 51500,
      timeInForce: 'GTC',
    },
  },
  responses: {
    orderCreated: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      userId: '550e8400-e29b-41d4-a716-446655440001',
      symbol: 'BTC/USDT',
      side: 'BUY',
      type: 'LIMIT',
      status: 'OPEN',
      quantity: 0.1,
      filledQuantity: 0,
      price: 50000,
      stopPrice: null,
      averageFillPrice: null,
      timeInForce: 'GTC',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    },
    orderFilled: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      userId: '550e8400-e29b-41d4-a716-446655440001',
      symbol: 'BTC/USDT',
      side: 'BUY',
      type: 'LIMIT',
      status: 'FILLED',
      quantity: 0.1,
      filledQuantity: 0.1,
      price: 50000,
      averageFillPrice: 50025,
      timeInForce: 'GTC',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:05:00.000Z',
    },
    orderCancelled: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      status: 'CANCELLED',
      updatedAt: '2024-01-01T00:10:00.000Z',
    },
    errors: {
      insufficientBalance: {
        statusCode: 400,
        message: 'Insufficient USDT balance. Required: 5000, Available: 1000',
        error: 'Bad Request',
      },
      invalidPrice: {
        statusCode: 400,
        message: 'Order price 60000 is too far from market price 50000. Difference: 20.00%',
        error: 'Bad Request',
      },
      orderNotFound: {
        statusCode: 400,
        message: 'Order not found',
        error: 'Bad Request',
      },
    },
  },
  users: {
    testUserIds: [
      '550e8400-e29b-41d4-a716-446655440001', // Alice
      '550e8400-e29b-41d4-a716-446655440002', // Bob
      '550e8400-e29b-41d4-a716-446655440003', // Charlie
    ],
  },
};
