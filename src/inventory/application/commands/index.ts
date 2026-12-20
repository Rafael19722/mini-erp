import { DeductStockHandler } from './deduct-stock.js';
import { RegisterStockEntryHandler } from './register-stock-entry.js';
import { ReleaseReservationHandler } from './release-reservation.js';
import { ReserveStockHandler } from './reserve-stock.js';

export const stockCommandHandlers = [
  RegisterStockEntryHandler,
  ReserveStockHandler,
  ReleaseReservationHandler,
  DeductStockHandler,
];
