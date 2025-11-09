# syntax=docker/dockerfile:1

# Stage 1: Install PHP dependencies with Composer
FROM composer:2 AS deps
WORKDIR /app
# Copy only composer files first for better caching
COPY composer.json composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress || true

# Stage 2: Runtime image
FROM php:8.2-cli

# Install extensions needed by the app
RUN docker-php-ext-install pdo pdo_mysql

# Working directory for the app
WORKDIR /app

# Copy application source
COPY . /app
# Copy vendor from deps stage (if present)
COPY --from=deps /app/vendor /app/vendor

# Expose the port used by Railway
# Railway will set PORT env var. We'll default to 8080 for local runs.
ENV PORT=8080

# Start the PHP built-in server serving the backend directory
CMD ["sh", "-c", "php -S 0.0.0.0:$PORT -t /app"]
