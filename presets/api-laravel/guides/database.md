# Database

- Every schema change is a new migration; never edit one that has been applied.
- Migration names are `<timestamp>_<snake_case>.php` (**checked**).
- Foreign keys, unique constraints and indexes are declared in the migration, not only in PHP. Uniqueness is a constraint, not
  only a check.
- User-owned rows carry `user_id` with `cascadeOnDelete()`, and every query filters on it.
- Money is integer cents, durations are integers with the unit in the name. No floats.
- Instants are timezone-aware UTC (`timestampsTz`, `timestampTz`); calendar days are `date`.
- Eager-load relations used in a list; no queries in loops. Every list is paginated and every hot path indexed.
- Explicit `$fillable` and `casts()` on every model (**checked**: never `$guarded = []`).
- Seeders are idempotent.
- Tests run on SQLite in memory: a query that needs PostgreSQL gets its test run against PostgreSQL.

```php
Schema::create('orders', function (Blueprint $table) {
    $table->uuid('id')->primary();
    $table->foreignId('user_id')->constrained()->cascadeOnDelete();
    $table->string('status', 16);
    $table->unsignedInteger('total_cents');
    $table->date('deliver_on');
    $table->timestampsTz();
    $table->index(['user_id', 'status']);
});
```

Match the key type of `user_id` to the `users` table of the project.
