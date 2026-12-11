# MoveOn support contact configuration

The student support UI reads two public Vite environment variables. They are intentionally blank until the MoveOn team supplies the official destinations.

- `VITE_MOVEON_SUPPORT_ENDPOINT`: HTTPS endpoint that accepts `POST` JSON with `name`, `email`, `subject`, `priority`, `description`, and `source`. A successful 2xx response confirms submission. The browser sends no API key or credential.
- `VITE_MOVEON_WHATSAPP_URL`: verified HTTPS URL on `wa.me` or `api.whatsapp.com/send`, with the official MoveOn phone number. The UI rejects other hosts/protocols and leaves the button disabled when unset.

Copy `.env.example` to a local Vite environment file and fill these values only after the official endpoint and number are confirmed. Do not commit a local environment file. Do not reuse a Marketing Core CRM endpoint: MoveOn is a separate platform. The backend must validate requests, apply rate limits, and avoid logging unnecessary personal data.

When the endpoint is blank or invalid, the form reports that the request was not sent and does not persist its contents. Until a real endpoint and WhatsApp destination are configured, neither contact channel is represented as live.
