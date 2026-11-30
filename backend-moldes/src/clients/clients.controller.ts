import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Auth, CurrentUser, OptionalAuth } from '../auth/auth.decorator';
import type { AuthUser } from '../auth/permissions';
import { imageUploadOptions } from '../storage/image-upload';
import { StorageService } from '../storage/storage.service';
import { requestedLang } from '../translations/lang';
import { TranslationsService } from '../translations/translations.service';
import { ClientsService } from './clients.service';
import { ReorderClientsDto } from './dto/reorder-clients.dto';
import { CreateClientDto, UpdateClientDto } from './dto/save-client.dto';

/** Logos são exibidos pequenos: 600 px no maior lado bastam. */
const LOGO_MAX_SIDE = 600;

@Controller('clients')
export class ClientsController {
  constructor(
    private readonly clientsService: ClientsService,
    private readonly storage: StorageService,
    private readonly translations: TranslationsService,
  ) {}

  // Sem login, só os ativos (é o que o site mostra). No painel, todos.
  @OptionalAuth()
  @Get()
  async findAll(
    @CurrentUser() user: AuthUser | undefined,
    @Query('lang') langParam?: string,
  ) {
    const canManage = user?.permissions.includes('clients') ?? false;
    const clients = await this.clientsService.findAll(!canManage);
    const lang = requestedLang(langParam);
    return lang ? this.translations.overlay('client', clients, lang) : clients;
  }

  @Auth('clients')
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientsService.findOne(id);
  }

  @Auth('clients')
  @Post()
  create(@Body() body: CreateClientDto) {
    return this.clientsService.create(body);
  }

  // Antes de ':id', para "order" não ser tratado como id.
  @Auth('clients')
  @Put('order')
  reorder(@Body() body: ReorderClientsDto) {
    return this.clientsService.reorder(body.ids);
  }

  @Auth('clients')
  @Put(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateClientDto,
  ) {
    return this.clientsService.update(id, body);
  }

  @Auth('clients')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientsService.remove(id);
  }

  @Auth('clients')
  @Post(':id/logo')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  async uploadLogo(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    // Confere que o cadastro existe antes de guardar o arquivo.
    await this.clientsService.findOne(id);
    const logoUrl = await this.storage.saveImage(file, LOGO_MAX_SIDE);
    return this.clientsService.setLogo(id, logoUrl);
  }

  @Auth('clients')
  @Delete(':id/logo')
  removeLogo(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientsService.removeLogo(id);
  }
}
