import { Module } from '@nestjs/common';
import { IspboxModule } from '../ispbox/ispbox.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [IspboxModule],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
