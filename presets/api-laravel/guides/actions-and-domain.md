# Actions and domain

One business operation is one Action: `node scripts/new-action.mjs <Module> <VerbPhrase>`. It creates the Action and its test.

```php
<?php

declare(strict_types=1);

namespace App\Domain\Orders\Actions;

use App\Domain\Orders\Enums\OrderStatus;
use App\Domain\Orders\Exceptions\OrdersException;
use App\Domain\Orders\Models\Order;
use App\Domain\Users\Models\User;
use Illuminate\Support\Facades\DB;

final class CancelOrder
{
    public function __construct(private readonly ReleaseStock $releaseStock) {}

    public function handle(User $user, string $orderId, string $reason): Order
    {
        return DB::transaction(function () use ($user, $orderId, $reason): Order {
            $order = Order::query()
                ->where('user_id', $user->id)   // another user's order is "not found"
                ->lockForUpdate()
                ->find($orderId) ?? throw OrdersException::notFound();

            if ($order->status !== OrderStatus::Open) {
                throw OrdersException::notOpen();
            }

            $order->update(['status' => OrderStatus::Cancelled, 'cancel_reason' => $reason]);
            $this->releaseStock->handle($order);

            return $order;
        });
    }
}
```

## Rules

- A public `handle()` and a verb-phrase name (**checked**).
- Rules run in the order the issue states them; the first failure throws a domain exception.
- A write that depends on a read runs in `DB::transaction` with `lockForUpdate`.
- Actions take typed values, models or `Data` objects, never a request.
- Dependencies are injected through the constructor; an Action composes other Actions.
- Side effects that leave the database (mail, HTTP) happen after commit: `defer()` or a job with `afterCommit`.
- Every query on user data filters by the owner.
- Statuses are backed enums in `Enums/`, cast on the model.

Related: [errors-and-contract](errors-and-contract.md), [database](database.md), [testing](testing.md).
