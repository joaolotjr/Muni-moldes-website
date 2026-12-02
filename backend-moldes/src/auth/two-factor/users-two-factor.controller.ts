import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Auth, CurrentUser } from '../auth.decorator';
import type { AuthUser } from '../permissions';
import { TwoFactorService } from './two-factor.service';

/** Administradores resetam o 2FA de outra pessoa (perdeu o celular e os códigos). */
@Auth('users')
@Controller('users')
export class UsersTwoFactorController {
  constructor(private readonly twoFactor: TwoFactorService) {}

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id/2fa')
  reset(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.twoFactor.resetFor(id, actor.userId);
  }
}
