# Angular
angular app must have these folders:

src/
├── app/
│   ├── core/               # Singleton system foundation (Infrastructure)
│   │   ├── models/         # Typescript interfaces that maps the model of response from services
│   │   ├── services/       # mapping of api endpoint with parameters and response interface from models
│   │   └── auth/           # Authentication guards, tokens, interceptors
│   │
│   ├── shared/             # Reusable UI building blocks (Dumb components)
│   │   ├── components/     # UI components (buttons, modals, badges)
│   │   ├── directives/     # Custom DOM behaviors (autofocus, infinite scroll)
│   │   ├── pipes/          # Formatters (currency, dates, localization)
│   │   └── environments/   # Environment profiles (dev, prod, staging)
│   │
│   ├── features/           # Vertical slices of business logic (Smart domains)
│   │   ├── auth/           # Login, registration, password reset pages
│   │   ├── project/        # The list of projects and create project
│   │   └── dashboard/      # Main application dashboard layout and charts
│   │
│   ├── app.config.ts       # Application providers, routing, and hydration configs
│   ├── app.routes.ts       # Top-level application routing paths
│   └── app.component.ts    # Main root component entry point
│
├── assets/                 # Static media (images, fonts, icons)
└── styles.scss             # Global application styles