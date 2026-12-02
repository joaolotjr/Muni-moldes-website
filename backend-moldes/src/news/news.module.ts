import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { NewsPost } from './entities/news-post.entity';
import { NewsController } from './news.controller';
import { NewsService } from './news.service';

@Module({
  imports: [TypeOrmModule.forFeature([NewsPost]), UsersModule],
  controllers: [NewsController],
  providers: [NewsService],
  // Usado também pelo servidor MCP (src/ai).
  exports: [NewsService],
})
export class NewsModule {}
