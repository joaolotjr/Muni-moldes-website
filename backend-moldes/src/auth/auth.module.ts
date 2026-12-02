import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { JwtStrategy } from './jwt.strategy';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { sessionIdleMinutes } from './session';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { UserRecoveryCode } from '../users/entities/recovery-code.entity';
import { TwoFactorService } from './two-factor/two-factor.service';
import { UsersTwoFactorController } from './two-factor/users-two-factor.controller';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    TypeOrmModule.forFeature([User, UserRecoveryCode]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        // Um minuto de folga sobre o tempo de inatividade, para a renovação feita
        // pelo painel não disputar corrida com o vencimento do token.
        signOptions: { expiresIn: `${sessionIdleMinutes(configService) + 1}m` },
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [AuthService, JwtStrategy, TwoFactorService],
  controllers: [AuthController, UsersTwoFactorController],
})
export class AuthModule {}
