import { PrismaClient, Widget as PrismaWidget } from '@prisma/client';
import { generateWidgetKey } from '../../utils/helpers';
import { renderWidgetHTML, WidgetRenderConfig } from './widget.renderer';
import { logger } from '../../utils/logger';

const log = logger.create('WidgetService');

export class WidgetService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Get or create widget for a user.
   */
  async getOrCreateWidget(userId: string): Promise<PrismaWidget> {
    let widget = await this.prisma.widget.findUnique({ where: { userId } });

    if (!widget) {
      widget = await this.prisma.widget.create({
        data: {
          userId,
          widgetKey: generateWidgetKey(),
        },
      });
      log.info(`Created widget for user ${userId}`, { widgetKey: widget.widgetKey });
    }

    return widget;
  }

  /**
   * Get widget by widget key (public, no auth needed).
   */
  async getWidgetByKey(widgetKey: string): Promise<PrismaWidget | null> {
    return this.prisma.widget.findUnique({ where: { widgetKey } });
  }

  /**
   * Update widget settings.
   */
  async updateWidget(
    userId: string,
    data: Partial<{
      tiktokUsername: string;
      ttsEnabled: boolean;
      ttsVoice: string;
      ttsSpeed: number;
      ttsVolume: number;
      ttsReadName: boolean;
      ttsPrefix: string;
      filterSpam: boolean;
      filterLinks: boolean;
      filterMaxLen: number;
      blockedWords: string[];
      overlayTheme: string;
      overlayFont: number;
      overlayMax: number;
      overlayAvatar: boolean;
      overlayAnimation: string;
      overlayDuration: number;
      overlayBg: string;
      overlayColor: string;
    }>
  ): Promise<PrismaWidget> {
    const widget = await this.prisma.widget.findUnique({ where: { userId } });
    if (!widget) throw new Error('Widget not found');

    // If blockedWords is an array, stringify it for SQLite
    const updateData: Record<string, unknown> = { ...data };
    if (Array.isArray(data.blockedWords)) {
      updateData.blockedWords = JSON.stringify(data.blockedWords);
    }

    return this.prisma.widget.update({
      where: { userId },
      data: updateData,
    });
  }

  /**
   * Update widget status.
   */
  async updateStatus(userId: string, status: string): Promise<void> {
    await this.prisma.widget.update({
      where: { userId },
      data: { status },
    }).catch(() => {});
  }

  /**
   * Update widget status by widgetKey.
   */
  async updateStatusByKey(widgetKey: string, status: string): Promise<void> {
    await this.prisma.widget.update({
      where: { widgetKey },
      data: { status },
    }).catch(() => {});
  }

  /**
   * Update TikTok room info on the widget.
   */
  async updateRoomInfo(
    widgetKey: string,
    data: { tiktokUsername: string; tiktokRoomId: string | null }
  ): Promise<void> {
    await this.prisma.widget.update({
      where: { widgetKey },
      data: {
        tiktokUsername: data.tiktokUsername,
        tiktokRoomId: data.tiktokRoomId,
      },
    }).catch(() => {});
  }

  /**
   * Regenerate the widget key.
   */
  async regenerateKey(userId: string): Promise<PrismaWidget> {
    const widget = await this.prisma.widget.findUnique({ where: { userId } });
    if (!widget) throw new Error('Widget not found');

    return this.prisma.widget.update({
      where: { userId },
      data: { widgetKey: generateWidgetKey() },
    });
  }

  /**
   * Render the widget HTML page.
   */
  renderWidgetPage(widget: PrismaWidget, baseUrl: string): string {
    const config: WidgetRenderConfig = {
      widgetKey: widget.widgetKey,
      theme: widget.overlayTheme,
      fontSize: widget.overlayFont,
      maxComments: widget.overlayMax,
      showAvatar: widget.overlayAvatar,
      animation: widget.overlayAnimation,
      duration: widget.overlayDuration,
      bgColor: widget.overlayBg,
      textColor: widget.overlayColor,
      socketUrl: baseUrl,
    };

    return renderWidgetHTML(config);
  }

  /**
   * Get parsed blockedWords array from widget.
   */
  getParsedBlockedWords(widget: PrismaWidget): string[] {
    try {
      return JSON.parse(widget.blockedWords);
    } catch {
      return [];
    }
  }
}
