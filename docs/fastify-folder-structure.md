# Fastify as Backend API

## Folder Structure
Fastify ideal project structures as backend api

my-fastify-api/
├── src/
│   ├── config/             # App configuration and env validation
│   ├── plugins/            # Fastify plugins (Db connections, JWT, CORS)
│   ├── modules/            # Feature-based folders
│   │   ├── users/
│   │   │   ├── users.routes.js       # Fastify route registration
│   │   │   ├── users.controller.js   # HTTP layer (request/reply)
│   │   │   ├── users.service.js      # Business logic
│   │   │   ├── users.repository.js   # Database queries
│   │   │   └── users.schema.js       # Fastify JSON serialization schemas
│   │   └── products/
│   │       ├── products.routes.js
│   │       ├── products.controller.js
│   │       ├── products.service.js
│   │       └── products.repository.js
│   ├── app.js              # Application entry point & plugin loading
│   └── server.js           # Server listener initialization
├── .env.example
├── package.json
└── README.md

## Base Response of the API Endpoints
Sample JSON and Datatype below

{
    isSuccess: boolean;
    message: string;
    rows?: number;
    data: array | object | number | string | boolean
}