export type BottleBalanceOperation = 'issued' | 'returned';

export class BottleBalanceError extends Error {
  constructor(
    readonly code: 'INVALID_BOTTLE_BALANCE' | 'NEGATIVE_BALANCE',
    message: string,
  ) {
    super(message);
    this.name = 'BottleBalanceError';
  }
}

export function calculateBottleBalance(
  currentBalance: number,
  quantity: number,
  operation: BottleBalanceOperation,
): number {
  if (
    !Number.isSafeInteger(currentBalance) ||
    currentBalance < 0 ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0
  ) {
    throw new BottleBalanceError(
      'INVALID_BOTTLE_BALANCE',
      'Bottle balance and transaction quantity must be positive whole numbers',
    );
  }

  const nextBalance = currentBalance + (operation === 'returned' ? -quantity : quantity);
  if (nextBalance < 0) {
    throw new BottleBalanceError(
      'NEGATIVE_BALANCE',
      'Cannot return more bottles than the customer currently holds',
    );
  }
  return nextBalance;
}
