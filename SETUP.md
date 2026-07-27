# Setup Instructions

## Environment Configuration

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` with your local configuration:
   - **Database Configuration**: Update with your MySQL/MariaDB credentials
   - **Email Configuration**: For password reset functionality, configure your SMTP settings
   - **Environment**: Set to `development` for local development

## Database Setup

1. Create a MySQL database named `midtermProject` (or your preferred name)
2. Update the `DB_NAME` in your `.env` file if using a different name
3. Import the database schema if available

## Email Configuration (Optional)

For password reset functionality to work, you need to configure email settings:

**For Gmail:**
1. Enable 2-factor authentication on your Google account
2. Generate an App Password: Google Account → Security → 2-Step Verification → App Passwords
3. Use the App Password in `MAIL_PASSWORD` field

**For other email providers:**
- Update `MAIL_HOST` and `MAIL_PORT` according to your provider's SMTP settings
- Use your email credentials for `MAIL_USERNAME` and `MAIL_PASSWORD`

## Web Server Configuration

Ensure your web server (Apache/Nginx) is configured to serve the project from the appropriate directory.

## Dependencies

This project uses PHPMailer for email functionality. Make sure the vendor directory exists or run:
```bash
composer install
```

## Development vs Production

- Set `ENVIRONMENT=development` in `.env` for development (shows errors)
- Set `ENVIRONMENT=production` for production (hides errors)
