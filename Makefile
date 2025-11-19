.PHONY: help install dev start migrate clean docker-build docker-up docker-down test

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	bun install

dev: ## Run development server with auto-reload
	bun run dev

start: ## Run production server
	bun run start

migrate: ## Run database migrations
	bun run db:migrate

test: ## Run tests
	bun test

build: ## Build the application
	bun run build

clean: ## Clean generated files and database
	rm -rf node_modules dist data/*.db data/*.db-*

docker-build: ## Build Docker image
	docker build -t shortlink-lite .

docker-up: ## Start Docker Compose services
	docker-compose up -d

docker-down: ## Stop Docker Compose services
	docker-compose down

docker-logs: ## View Docker Compose logs
	docker-compose logs -f

docker-shell: ## Open shell in Docker container
	docker-compose exec app sh
