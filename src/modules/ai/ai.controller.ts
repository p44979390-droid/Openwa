import {
  Controller,
  Post,
  Get,
  Body,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { AIService } from './ai.service';
import {
  AIChatRequestDto,
  AIChatResponseDto,
  AIStatusDto,
  AIModel,
} from './dto/chat.dto';

@ApiTags('ai')
@Controller('ai')
export class AIController {
  constructor(private readonly aiService: AIService) {}

  /**
   * Check if Groq AI is configured and available.
   */
  @Get('status')
  @ApiOperation({ summary: 'Get AI service status' })
  @ApiResponse({ status: 200, description: 'AI status', type: AIStatusDto })
  getStatus(): AIStatusDto {
    return this.aiService.getStatus();
  }

  /**
   * Send a message to Groq AI and get a response.
   * Useful for smart replies, message drafting, and analysis.
   */
  @Post('chat')
  @ApiOperation({ summary: 'Chat with Groq AI' })
  @ApiBody({ type: AIChatRequestDto })
  @ApiResponse({ status: 200, description: 'AI response', type: AIChatResponseDto })
  @ApiResponse({ status: 503, description: 'AI not configured (missing GROQ_API_KEY)' })
  @ApiResponse({ status: 400, description: 'Validation error or AI request failed' })
  async chat(@Body() dto: AIChatRequestDto): Promise<AIChatResponseDto> {
    if (!this.aiService.isConfigured()) {
      throw new UnauthorizedException('Groq AI is not configured. Set GROQ_API_KEY environment variable.');
    }
    return this.aiService.chat(dto);
  }
}
