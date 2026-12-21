# Architecture

Python reads typed Excel cells, applies documented transformations, and generates a private local dataset and audit. React consumes a versioned data bundle and keeps filtering, aggregation and exception logic independent of rendering. The default Vite build uses a fictional fixture. The original workbook and all source-derived output stay under ignored paths or extensions.

The web app has six views in a persistent navigation shell. Booking month and other performance filters are shared across the four dashboard views. The quality view explains the full workbook population. Local storage keeps CRM records under a versioned key. A production service would own identity, authorization and durable data.
