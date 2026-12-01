import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, Repository } from 'typeorm';
import { StorageService } from '../storage/storage.service';
import { TranslationsService } from '../translations/translations.service';
import { CreateClientDto, UpdateClientDto } from './dto/save-client.dto';
import { Client } from './entities/client.entity';

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client)
    private readonly clientsRepository: Repository<Client>,
    private readonly storage: StorageService,
    private readonly translations: TranslationsService,
  ) {}

  /** Na ordem definida no painel. No site, só os ativos. */
  findAll(onlyActive: boolean): Promise<Client[]> {
    return this.clientsRepository.find({
      where: onlyActive ? { is_active: true } : {},
      order: { sort_order: 'ASC', name: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Client> {
    const client = await this.clientsRepository.findOne({ where: { id } });
    if (!client) throw new NotFoundException('Cliente não encontrado.');
    return client;
  }

  async create(data: CreateClientDto): Promise<Client> {
    // O novo entra no fim da ordem.
    const { max } = (await this.clientsRepository
      .createQueryBuilder('client')
      .select('MAX(client.sort_order)', 'max')
      .getRawOne<{ max: number | null }>()) ?? { max: null };
    const saved = await this.clientsRepository.save(
      this.clientsRepository.create({
        ...(data as DeepPartial<Client>),
        sort_order: (max ?? -1) + 1,
      }),
    );
    await this.translations.sync('client', saved.id, saved);
    return saved;
  }

  async update(id: string, data: UpdateClientDto): Promise<Client> {
    const client = await this.findOne(id);
    const saved = await this.clientsRepository.save(
      this.clientsRepository.merge(client, data as DeepPartial<Client>),
    );
    await this.translations.sync('client', id, saved);
    return saved;
  }

  async remove(id: string): Promise<void> {
    const client = await this.findOne(id);
    await this.clientsRepository.remove(client);
    await this.translations.remove('client', id);
    await this.storage.removeByUrl(client.logo_url);
  }

  /** Grava a ordem: a posição na lista vira a ordem. */
  async reorder(ids: string[]): Promise<Client[]> {
    const existing = await this.clientsRepository.find();
    const known = new Set(existing.map((c) => c.id));
    if (ids.length !== known.size || ids.some((id) => !known.has(id))) {
      throw new BadRequestException(
        'A lista precisa ter todos os cadastros, sem repetir. Recarregue a página e tente de novo.',
      );
    }
    await this.clientsRepository.manager.transaction(async (manager) => {
      for (const [index, id] of ids.entries()) {
        await manager.update(Client, { id }, { sort_order: index });
      }
    });
    return this.findAll(false);
  }

  /** Troca o logo e apaga o anterior do armazenamento. */
  async setLogo(id: string, logoUrl: string): Promise<Client> {
    const client = await this.findOne(id);
    const previous = client.logo_url;
    client.logo_url = logoUrl;
    const saved = await this.clientsRepository.save(client);
    await this.storage.removeByUrl(previous);
    return saved;
  }

  async removeLogo(id: string): Promise<Client> {
    const client = await this.findOne(id);
    const previous = client.logo_url;
    client.logo_url = null;
    const saved = await this.clientsRepository.save(client);
    await this.storage.removeByUrl(previous);
    return saved;
  }
}
