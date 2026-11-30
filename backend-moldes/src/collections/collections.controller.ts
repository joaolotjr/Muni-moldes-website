import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  Query,
  NotFoundException,
  ParseUUIDPipe,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CollectionsService } from './collections.service';
import { Auth, CurrentUser, OptionalAuth } from '../auth/auth.decorator';
import type { AuthUser } from '../auth/permissions';
import { isVisibleNow } from '../visibility';
import { StorageService } from '../storage/storage.service';
import { imageUploadOptions } from '../storage/image-upload';
import { requestedLang } from '../translations/lang';
import { TranslationsService } from '../translations/translations.service';

import {
  CreateCollectionDto,
  UpdateCollectionDto,
} from './dto/save-collection.dto';
import { ReorderCollectionsDto } from './dto/reorder-collections.dto';

@Controller('collections')
export class CollectionsController {
  constructor(
    private readonly collectionsService: CollectionsService,
    private readonly storage: StorageService,
    private readonly translations: TranslationsService,
  ) {}

  // Sem login, só as categorias visíveis no site.
  @OptionalAuth()
  @Get()
  async findAll(
    @CurrentUser() user: AuthUser | undefined,
    @Query('public') isPublic?: string,
    @Query('lang') langParam?: string,
  ) {
    const collections = await this.collectionsService.findAll(
      !user || isPublic === 'true',
    );
    const lang = requestedLang(langParam);
    return lang
      ? this.translations.overlay('collection', collections, lang)
      : collections;
  }

  @OptionalAuth()
  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('lang') langParam?: string,
  ) {
    const collection = await this.collectionsService.findOne(id);
    if (!user && !isVisibleNow(collection)) {
      throw new NotFoundException(`Collection #${id} not found`);
    }
    const lang = requestedLang(langParam);
    return lang
      ? this.translations.overlayOne('collection', collection, lang)
      : collection;
  }

  @Auth('collections')
  @Post()
  create(@Body() body: CreateCollectionDto) {
    return this.collectionsService.create(body);
  }

  // Antes de ':id', para "order" não ser tratado como id.
  @Auth('collections')
  @Put('order')
  reorder(@Body() body: ReorderCollectionsDto) {
    return this.collectionsService.reorder(body.ids);
  }

  @Auth('collections')
  @Put(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCollectionDto,
  ) {
    return this.collectionsService.update(id, body);
  }

  @Auth('collections')
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.collectionsService.remove(id);
  }

  @Auth('collections')
  @Post(':id/cover')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  async uploadCover(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    // Confere que a categoria existe antes de guardar o arquivo.
    await this.collectionsService.findOne(id);
    const imageUrl = await this.storage.saveImage(file);
    return this.collectionsService.setCover(id, imageUrl);
  }

  @Auth('collections')
  @Delete(':id/cover')
  removeCover(@Param('id', ParseUUIDPipe) id: string) {
    return this.collectionsService.removeCover(id);
  }
}
