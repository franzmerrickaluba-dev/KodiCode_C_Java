# syntax=docker/dockerfile:1

# Stage 1: Install PHP dependencies with Composer
FROM composer:2 AS deps
WORKDIR /app
# Composer files live in the repo under backend/
COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress || true

# Stage 2: Runtime image with Apache
FROM php:8.2-apache

# Install extensions and enable Apache modules
RUN docker-php-ext-install pdo pdo_mysql \
    && a2enmod headers rewrite \
    && sed -i 's!/var/www/html!/var/www/html!g' /etc/apache2/sites-available/000-default.conf \
    && sed -i 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

# Set working dir to Apache DocumentRoot
WORKDIR /var/www/html

# Copy only the backend application source from the repo
COPY backend/ /var/www/html/

# Copy Composer vendor from deps stage
COPY --from=deps /app/vendor /var/www/html/vendor

# Apache listens on 80; Railway will route traffic accordingly
EXPOSE 80

# Start Apache (default CMD from base image)
CMD ["apache2-foreground"]
