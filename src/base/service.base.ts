class BaseService<TDb> {
  protected prisma: TDb;

  constructor(prisma: TDb) {
    this.prisma = prisma;
  }

  protected paginate = <T>(
    data: T,
    params: { count?: number; take?: number; skip?: number }
  ): {
    items: T;
    page?: number;
    limit?: number;
    totalItems?: number;
    totalPages?: number;
  } => {
    const { count, take, skip = 0 } = params;
    if (!count) return { items: data };

    const size = take && take > 0 ? take : count;
    const page = Math.floor(skip / size) + 1;
    const totalPages = Math.ceil(count / size);

    return {
      page,
      limit: size,
      totalItems: count,
      totalPages,
      items: data,
    };
  };
}

export default BaseService;
