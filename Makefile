# Thin wrapper over npm scripts; Windows users run `npm run <target>` instead.
.PHONY: start setup dev companion seed stop

start: ## Set up, then run the Hub, API and MongoDB in Docker
	npm run start

setup: ## Create .env files and npm install in every package folder
	npm run setup

dev: ## Start MongoDB, backend and ui with one command
	npm run dev

companion: ## Build the browser extension into companion/extensions
	npm run companion

seed: ## Add the demo project to the running Hub
	npm run seed

stop: ## Stop everything running in Docker; notes are kept
	npm run stop
