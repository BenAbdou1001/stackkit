FROM php:8.4-cli
RUN apt-get update && apt-get install -y --no-install-recommends git unzip libpq-dev libzip-dev \
    && docker-php-ext-install pcntl pdo_pgsql zip \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2.11.4 /usr/bin/composer /usr/bin/composer
