import { IsString, IsOptional, IsNumber, Min, Max, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum AIModel {
  LLAMA_3_3_70B = 'llama-3.3-70b-versatile',
  LLAMA_3_1_8B = 'llama-3.1-8b-instant',
  MIXTRAL_8X7B = 'mixtral-8x7b-32768',
  GEMMA_7B = 'gemma-7b-it',
}

export class AIChatRequestDto {
  @IsString()
  @ApiProperty({ description: 'User message to send to AI' })
  message!: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Session context (WhatsApp session id)' })
  sessionId?: string;

  @IsOptional()
  @IsEnum(AIModel)
  @ApiPropertyOptional({ description: 'AI model to use', enum: AIModel, default: AIModel.LLAMA_3_3_70B })
  model?: AIModel;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(8192)
  @ApiPropertyOptional({ description: 'Max tokens in response', default: 1024 })
  maxTokens?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  @ApiPropertyOptional({ description: 'Temperature (0-2)', default: 0.7 })
  temperature?: number;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'System prompt for the AI' })
  systemPrompt?: string;
}

export class AIChatResponseDto {
  @ApiProperty({ description: 'AI response text' })
  response!: string;

  @ApiProperty({ description: 'Model used' })
  model!: string;

  @ApiPropertyOptional({ description: 'Tokens used' })
  tokensUsed?: number;

  @ApiProperty({ description: 'Timestamp' })
  timestamp!: Date;
}

export class AIStatusDto {
  @ApiProperty({ description: 'Whether AI is configured' })
  configured!: boolean;

  @ApiProperty({ description: 'Provider' })
  provider!: string;

  @ApiProperty({ description: 'Default model' })
  defaultModel!: string;
}
