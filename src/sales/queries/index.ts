import { GetOrderDetailHandler } from './get-order-detail.js';
import { ListOrdersHandler } from './list-orders.js';

export const orderQueryHandlers = [ListOrdersHandler, GetOrderDetailHandler];
