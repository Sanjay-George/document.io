# Thin wrapper over npm scripts; Windows users run `npm run <target>` instead.
.PHONY: setup dev stop

setup: ## Create .env files and npm install in every package folder
	npm run setup

dev: ## Start MongoDB, backend and ui with one command
	npm run dev

stop: ## Stop the MongoDB containers
	npm run stop
