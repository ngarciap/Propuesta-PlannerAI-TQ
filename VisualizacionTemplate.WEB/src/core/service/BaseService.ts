import { BaseRepository, type Id } from '../repository/BaseRepository';

export abstract class BaseService<T> {
    protected repository: BaseRepository<T>;

    constructor(repository: BaseRepository<T>) {
        this.repository = repository;
    }

    async fetchAll(params?: Record<string, string>): Promise<T[]> {
        return this.repository.getAll(params);
    }

    async fetchById(id: Id): Promise<T> {
        return this.repository.getById(id);
    }

    async save(record: Partial<T>): Promise<string | boolean> {
        const limpio: Record<string, unknown> = { ...record };
        for (const campo of Object.keys(limpio)) {
            if (limpio[campo] === '' && campo.toLowerCase().endsWith('id')) {
                limpio[campo] = null;
            }
        }
        const id = limpio.id as Id | null | undefined;
        return id ? this.repository.update(id, limpio as Partial<T>) : this.repository.create(limpio as Partial<T>);
    }

    async remove(id: Id): Promise<boolean> {
        return this.repository.delete(id);
    }
}
