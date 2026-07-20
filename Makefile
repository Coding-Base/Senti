.PHONY: build up down restart logs backend-migrate backend-migrations backend-superuser backend-test frontend-install frontend-dev frontend-build frontend-test clean

build:
	docker-compose build

up:
	docker-compose up -d

down:
	docker-compose down

restart:
	docker-compose restart

logs:
	docker-compose logs -f

backend-migrate:
	docker-compose exec backend python manage.py migrate

backend-migrations:
	docker-compose exec backend python manage.py makemigrations

backend-seed:
	docker-compose exec backend python manage.py seed_demo_data

setup: backend-migrations backend-migrate backend-seed

backend-superuser:
	docker-compose exec backend python manage.py createsuperuser

backend-test:
	docker-compose exec backend python manage.py test


frontend-install:
	cd frontend && npm install

frontend-dev:
	cd frontend && npm run dev

frontend-build:
	cd frontend && npm run build

frontend-test:
	cd frontend && npm run test

clean:
	docker-compose down -v
	find . -type d -name "__pycache__" -exec rm -r {} +
	find . -type d -name ".next" -exec rm -r {} +
	find . -type d -name "node_modules" -exec rm -r {} +
