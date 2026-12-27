# Backend architecture

Laravel 13, PostgreSQL, Pest, Pint, Larastan. Rules marked **checked** fail `node scripts/check-architecture.mjs`.

## 1. Folders

```
app/
├── Domain/<Module>/     the business: Actions Data Enums Events Exceptions Jobs Listeners Models Policies
├── Http/
│   ├── Controllers/Api/V1/
│   ├── Requests/Api/V1/<Module>/
│   ├── Resources/V1/<Module>/
│   └── Middleware/
└── Support/             cross-module helpers
database/migrations/     the schema
routes/api.php           every route, under /v1
tests/Feature/<Module>/  Pest tests mirroring the modules
```

## 2. Request flow

`Route → FormRequest → Controller → Action → Model`, answered by a Resource.

| Layer | Does | Never |
| --- | --- | --- |
| route | path, middleware (guard, throttle) | closures with logic |
| FormRequest | normalise, validate, authorise | business rules that need data |
| controller | call one Action, return one Resource | queries, transactions, inline validation (**checked**) |
| Action | every rule of one operation, transactions, events | `App\Http` or `Illuminate\Http` (**checked**) |
| model | table mapping, casts, relations, scopes | orchestration |
| Resource | the wire shape | queries |

## 3. Boundaries (checked)

- Module names are PascalCase, the folders inside a module are fixed, and the namespace matches the path.
- `env()` only in `config/`. No `dd`, `dump`, `die`, `exit` or `abort`.
- The stack is fixed: no Inertia, Livewire, Breeze, Fortify, Jetstream, Passport, JWT packages or spatie/laravel-permission. A
  new package needs the owner.

## 4. Between modules

A module reaches another through that module's Actions or events, not by writing its tables. Dependencies point one way. A
follow-up that must not fail the request is a listener or a queued job.

No repository layer on top of Eloquent: an Action queries its models directly, and a query used twice becomes a model scope.

Related: [actions-and-domain](actions-and-domain.md), [http-api](http-api.md), [naming](naming.md).
