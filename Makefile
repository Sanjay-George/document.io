# Thin wrapper over npm scripts; Windows users run `npm run <target>` instead.
.PHONY: setup dev companion stop

setup: ## Create .env files and npm install in every package folder
	npm run setup

dev: ## Start MongoDB, backend and ui with one command
	npm run dev

companion: ## Build the browser extension into companion/extensions
	npm run companion

stop: ## Stop the MongoDB containers
	npm run stop
