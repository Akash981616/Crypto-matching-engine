// src/websocket/websocket.module.ts
import { Module } from '@nestjs/common';
import { MarketDataGateway } from './market-data.gateway';
import { MatchingEngineModule } from '../matching-engine/matching-engine.module';

@Module({
  imports: [MatchingEngineModule],
  providers: [MarketDataGateway],
  exports: [MarketDataGateway],
})
export class WebSocketModule {}
