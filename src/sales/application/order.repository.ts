import { Order } from '../domain/order.js';
import { OrderNotFoundError } from './errors.js';

export abstract class OrderRepository {
  abstract findById(id: string): Promise<Order | undefined>;
  abstract save(order: Order): Promise<void>;

  async getById(id: string): Promise<Order> {
    const order = await this.findById(id);
    if (!order) {
      throw new OrderNotFoundError(id);
    }
    return order;
  }
}
