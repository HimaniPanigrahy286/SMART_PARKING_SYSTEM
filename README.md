# ParkSMART

ParkSMART is an intelligent, edge-connected parking and crowd prediction system designed to monitor parking lot occupancy, forecast availability, and provide real-time guidance to drivers and city administrators while maintaining strict data quality and privacy standards.

## Quick start

Run the following commands in order:

```bash
cp .env.example .env
make up
make migrate
make seed
```

Once running, open the interactive API documentation at:
[http://localhost:8000/docs](http://localhost:8000/docs)

## Environment

ParkSMART is configured via environment variables. Copy `.env.example` to `.env` and customize the variables as needed. In development mode, the default configuration works out of the box with `docker compose`.

## Simulated-data notice

> All occupancy, crowd and forecast values produced by simulator/ are SIMULATED. No local Bhubaneswar data has been collected or used for training.

## YOLO26 Licensing Notice

> **Decision Pending**: YOLO26 is released under AGPL-3.0 or an Enterprise commercial license. The ParkSMART team has not finalized whether to adopt AGPL-3.0 (with its corresponding network-use copyleft obligations) or purchase an Enterprise commercial license prior to any physical deployment. The licensing choice remains **decision pending**. Model weights belong under `/models` and must be mounted read-only. No model accuracy is claimed for Bhubaneswar.

## Repo map

- **backend**: FastAPI application providing core REST APIs, database models, migrations, and WebSocket feeds.
- **edge**: Edge compute vision processing client running on local cameras/nodes to extract vehicle occupancy counts without storing raw video.
- **simulator**: Synthesized traffic, vehicle arrival, and crowd simulator used for demonstration and testing.
- **forecast_worker**: Background service running occupancy prediction and time-series forecasting models.
- **web**: Web dashboard built for operators and administrators to monitor parking facilities and occupancy trends.
- **driver-app**: Driver-facing mobile/responsive application for finding available parking spaces and navigation guidance.
- **infra**: Infrastructure-as-code and container configurations, including Mosquitto MQTT broker configuration and TLS certificates.
- **scripts**: Utility scripts for database seeding, maintenance, and administrative tasks.

## Testing

Run test suites using the Makefile targets:

- Unit and Integration tests:
  ```bash
  make test
  ```
- End-to-end tests:
  ```bash
  make e2e
  ```
