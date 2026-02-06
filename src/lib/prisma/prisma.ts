import { PrismaPg } from '@prisma/adapter-pg';
import { logger } from '../logger/logger.js';

export type PrismaClientCtor<TClient> = new (args: any) => TClient;

export type BasePrismaOptions = {
  name: string;
  connectionString: string;
};

export class BasePrisma<
  TClient extends { $connect(): Promise<void>; $disconnect(): Promise<void> },
> {
  private readonly ClientCtor: PrismaClientCtor<TClient>;

  private readonly name: string;
  private readonly connectionString: string;

  protected adapter!: PrismaPg;
  protected client!: TClient;

  constructor(opts: BasePrismaOptions, clientCtor: PrismaClientCtor<TClient>) {
    this.name = opts.name;
    this.connectionString = opts.connectionString;

    this.ClientCtor = clientCtor;

    this.createClient();
    this.setupProcessHooks();
  }

  get prisma(): TClient {
    return this.client;
  }

  async disconnect(): Promise<void> {
    logger.info(`[prisma][${this.name}] disconnecting...`);
    await this.client.$disconnect();
    logger.info(`[prisma][${this.name}] disconnected`);
  }

  private createClient(): void {
    this.adapter = new PrismaPg({ connectionString: this.connectionString });
    this.client = new this.ClientCtor({ adapter: this.adapter });
    logger.info(`[prisma][${this.name}] connected`);
  }

  private setupProcessHooks() {
    let closing = false;

    const shutdown = () => {
      if (closing) return;
      closing = true;

      void (async () => {
        try {
          await this.disconnect();
        } catch {
          // silent
        }
        process.exit(0);
      })();
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }
}
