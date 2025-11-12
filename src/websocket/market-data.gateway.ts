import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { MatchingEngineService } from '../matching-engine/matching-engine.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: 'market-data',
})
export class MarketDataGateway 
  implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MarketDataGateway.name);
  private readonly subscriptions: Map<string, Set<string>> = new Map(); // symbol -> Set of socket IDs

  constructor(private readonly matchingEngine: MatchingEngineService) {}

  handleConnection(@ConnectedSocket() client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(@ConnectedSocket() client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);

    // Clean up subscriptions
    for (const [symbol, sockets] of this.subscriptions) {
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.subscriptions.delete(symbol);
      }
    }
  }

  /**
   * Subscribe to order book updates for a symbol
   */
  @SubscribeMessage('subscribe:orderbook')
  handleOrderBookSubscription(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { symbol: string },
  ) {
    const { symbol } = data;

    if (!this.subscriptions.has(symbol)) {
      this.subscriptions.set(symbol, new Set());
    }

    this.subscriptions.get(symbol)!.add(client.id);
    client.join(`orderbook:${symbol}`);

    this.logger.log(`Client ${client.id} subscribed to ${symbol} order book`);

    // Send initial order book snapshot
    try {
      const orderBook = this.matchingEngine.getOrderBookDepth(symbol, 20);
      client.emit('orderbook:snapshot', {
        symbol,
        bids: orderBook.bids,
        asks: orderBook.asks,
        timestamp: Date.now(),
      });
    } catch (error:any) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      client.emit('error', { message: error.message });
    }
  }

  /**
   * Unsubscribe from order book updates
   */
  @SubscribeMessage('unsubscribe:orderbook')
  handleOrderBookUnsubscription(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { symbol: string },
  ) {
    const { symbol } = data;

    const sockets = this.subscriptions.get(symbol);
    if (sockets) {
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.subscriptions.delete(symbol);
      }
    }

    client.leave(`orderbook:${symbol}`);
    this.logger.log(`Client ${client.id} unsubscribed from ${symbol} order book`);
  }

  /**
   * Broadcast order book update to all subscribers
   * Called by matching engine after trades
   */
  broadcastOrderBookUpdate(symbol: string, update: { bids: [number, number][]; asks: [number, number][] }) {
    this.server.to(`orderbook:${symbol}`).emit('orderbook:update', {
      symbol,
      ...update,
      timestamp: Date.now(),
    });
  }

  /**
   * Broadcast trade execution to all subscribers
   */
  broadcastTrade(symbol: string, trade: { price: number; quantity: number; side: string; timestamp: number }) {
    this.server.to(`orderbook:${symbol}`).emit('trade', {
      symbol,
      ...trade,
    });
  }

  /**
   * Send private order update to specific user
   */
  sendOrderUpdate(userId: string, order: any) {
    this.server.to(`user:${userId}`).emit('order:update', order);
  }
}
