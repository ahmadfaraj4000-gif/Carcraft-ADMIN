import {rewardRoutes} from './rewardHttp'
import { httpRouter } from 'convex/server'
import { auth } from './auth'

const http = httpRouter()
auth.addHttpRoutes(http)
rewardRoutes(http)

export default http
