// src/entities/trade.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, Index } from 'typeorm';
import { User } from './user.entity';

@Entity('trades')
@Index(['symbol', 'createdAt'])
export class Trade {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  symbol: string;

  @Column()
  @Index()
  buyOrderId: string;

  @Column()
  @Index()
  sellOrderId: string;

  @Column()
  buyerId: string;

  @Column()
  sellerId: string;

  @ManyToOne(() => User, (user) => user.buyTrades) 
  buyer: User;

  @ManyToOne(() => User, (user) => user.sellTrades) 
  seller: User;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  price: number;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  quantity: number;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  buyerFee: number;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  sellerFee: number;

  @CreateDateColumn()
  @Index()
  createdAt: Date;
}
