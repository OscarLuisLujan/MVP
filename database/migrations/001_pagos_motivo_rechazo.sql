-- Motivo de rechazo del pago (visible para el viajero)
ALTER TABLE pagos_reserva
  ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT;

-- Índice para consultar rápido los rechazados de una reserva
CREATE INDEX IF NOT EXISTS idx_pagos_reserva_estado
  ON pagos_reserva(id_reserva, estado);