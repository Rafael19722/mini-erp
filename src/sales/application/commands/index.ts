import { AddItemHandler } from './add-item.js';
import { CancelOrderHandler } from './cancel-order.js';
import { ConfirmApprovalHandler } from './confirm-approval.js';
import { CreateOrderHandler } from './create-order.js';
import { InvoiceOrderHandler } from './invoice-order.js';
import { RejectApprovalHandler } from './reject-approval.js';
import { RemoveItemHandler } from './remove-item.js';
import { RequestApprovalHandler } from './request-approval.js';

export const orderCommandHandlers = [
  CreateOrderHandler,
  AddItemHandler,
  RemoveItemHandler,
  RequestApprovalHandler,
  ConfirmApprovalHandler,
  RejectApprovalHandler,
  InvoiceOrderHandler,
  CancelOrderHandler,
];
