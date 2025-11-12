// src/risk/risk.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RiskManagementService } from './risk-management.service';
import { User } from '../entity/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [RiskManagementService],
  exports: [RiskManagementService],
})
export class RiskModule {}
