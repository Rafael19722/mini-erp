export const OrderStatus = {
  Draft: 'draft',
  PendingReservation: 'pending_reservation',
  Approved: 'approved',
  Invoiced: 'invoiced',
  Cancelled: 'cancelled',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
