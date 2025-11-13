# syntax=docker/dockerfile:1

# Stage 1: Install PHP dependencies with Composer
FROM composer:2 AS deps
WORKDIR /app
# Composer files live in this context
COPY composer.json ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress || true

# Stage 2: Runtime image with Apache
FROM php:8.2-apache

# Install required system packages, PHP extensions, and enable Apache modules
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       libzip-dev \
       zlib1g-dev \
    && rm -rf /var/lib/apt/lists/* \
    && docker-php-ext-install -j"$(nproc)" pdo pdo_mysql \
    && a2enmod headers rewrite \
    && sed -ri 's#DocumentRoot .*#DocumentRoot /var/www/html/backend#g' /etc/apache2/sites-available/000-default.conf \
    && sed -i 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

# Set working dir to Apache DocumentRoot
WORKDIR /var/www/html

# Copy full repository; backend lives at /var/www/html/backend
COPY . /var/www/html/

# Copy Composer vendor from deps stage
COPY --from=deps /app/vendor /var/www/html/vendor

# Adjust Apache to listen on the runtime PORT provided by Railway and bind the vhost
CMD ["sh", "-lc", "sed -ri 's/Listen 80/Listen ${PORT}/' /etc/apache2/ports.conf && sed -ri 's#<VirtualHost \*:80>#<VirtualHost *:${PORT}>#' /etc/apache2/sites-available/000-default.conf && apache2-foreground"]

