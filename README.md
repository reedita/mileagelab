# MileageLab

**Every kilometre tells a story.**

MileageLab is a vehicle intelligence and fuel management web application designed to help users track vehicle performance, calculate fuel consumption, manage expenses, and understand their driving costs.

It brings vehicle records, fuel history, trip calculations, expense tracking, and mileage insights together in one place.

---

## Features

### Vehicle Management
- Add and manage multiple vehicles.
- Store vehicle specifications, fuel types, tank capacity, and manufacturer mileage.
- Edit and remove vehicle records.

### Fuel & Mileage Tracking
- Record fuel refills and odometer readings.
- Track full-tank, partial-refill, and emergency top-up records.
- Calculate actual mileage using full-to-full fuel records.
- Review historical fuel consumption.
- Identify incomplete or inconsistent fuel records.

### Fuel & Trip Calculator
- Calculate estimated fuel requirements.
- Calculate fuel costs based on distance, mileage, and fuel price.
- Estimate one-way and round-trip expenses.
- Calculate cost per kilometre.
- Support different distance, volume, and mileage units.

### Expense Management
- Track fuel and other vehicle-related expenses.
- Categorise and review expenses.
- View expense summaries and spending breakdowns.
- Monitor vehicle running costs.

### Vehicle Insights
- Review historical mileage performance.
- Compare driving conditions.
- Explore mileage trends and estimates.
- Review data quality and calculation confidence.

### Vehicle Comparison
- Compare multiple vehicles.
- Review mileage and fuel consumption.
- Compare fuel expenses and running costs.
- Estimate monthly and yearly expenses using recorded data.

### Vehicle Modifications
- Record vehicle modifications.
- Maintain modification history.
- Compare mileage information before and after modifications.

### Tyre Calculator
- Calculate tyre sidewall height.
- Calculate overall tyre diameter and circumference.
- Compare alternative tyre sizes.
- Estimate percentage differences and speedometer deviation.

### Data Management
- Account-based data storage.
- Local browser persistence.
- Cloud synchronisation through Supabase.
- CSV export.
- Data backup and restoration.

---

## Technology Stack

MileageLab is built using:

- **HTML5** — Application structure.
- **CSS3** — Styling and responsive layouts.
- **Vanilla JavaScript** — Application logic and functionality.
- **Supabase** — Authentication and cloud database.
- **Chart.js** — Data visualisation.
- **Google Fonts** — Typography.

The frontend is intentionally built without a JavaScript framework.

---

## Project Structure

```text
mileagelab/
│
├── index.html
├── style.css
├── app.js
├── README.md
├── LICENSE
└── .gitignore
```

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/reedita/mileagelab.git
```

### 2. Open the project

```bash
cd mileagelab
```

### 3. Configure Supabase

MileageLab uses Supabase for authentication and cloud data storage.

Create a Supabase project and configure:

- Email authentication.
- The `app_data` database table.
- Row Level Security (RLS).
- Appropriate database access policies.

In `app.js`, configure the Supabase project URL and publishable key:

```javascript
const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_KEY = "YOUR_SUPABASE_PUBLISHABLE_KEY";
```

The publishable key is intended for public frontend use. Never put a Supabase secret or service-role key in browser code.

**Important:** Configure RLS before using real user accounts. Every user's database access must be restricted to their own records.

### 4. Run locally

Open the project using a local development server.

For example, in Visual Studio Code, use the Live Server extension and open `index.html`.

Do not rely on opening the file directly through `file://` for testing authentication and network functionality.

---

## Database Configuration

MileageLab uses an `app_data` table to store account-specific application data.

The frontend expects the following logical structure:

| Column | Purpose |
|---|---|
| `user_id` | Authenticated Supabase user ID |
| `data` | Application data stored as JSON |
| `updated_at` | Last update timestamp |

The `user_id` column should have a unique constraint, preferably as the primary key, to support the application's upsert operation.

Enable Row Level Security and ensure users can only access records associated with their authenticated account.

---

## Deployment

MileageLab can be hosted as a static web application.

It is compatible with platforms such as:

- [Vercel](https://vercel.com/)
- [Netlify](https://www.netlify.com/)
- GitHub Pages, subject to the application's backend and authentication configuration.

For Vercel:

1. Import the GitHub repository.
2. Select **Other** as the framework preset.
3. Leave the build command empty.
4. Use the project root as the output directory.
5. Deploy the application.
6. Configure the production URL in Supabase Authentication settings.

Ensure that authentication redirect URLs match the deployed domain.

---

## Security & Privacy

MileageLab uses Supabase authentication and account-based data storage.

Security considerations:

- Supabase Row Level Security should be enabled for private user data.
- Database policies must enforce user ownership.
- Service-role keys and other private credentials must never be exposed in frontend code.
- Production deployments should use HTTPS.
- Backups may contain personal vehicle and expense information. Store them securely.

The security of a deployment also depends on its database policies and configuration.

---

## Current Development Status

MileageLab is an actively developed project.

Features and integrations may evolve as development continues. Not every planned capability is necessarily available in the current version.

Progressive Web App installation and full offline data synchronisation are not included in the current release unless separately implemented.

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

## Author

**reedita**

GitHub: [@reedita](https://github.com/reedita)

---

*Built to make every kilometre count.*