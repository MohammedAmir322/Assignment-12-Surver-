const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config();

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.7hdu4l5.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true
    }
});

async function run() {
    try {
        await client.connect();

        const db = client.db("Meals-Collection");
        const mealsCollection = db.collection("meals");
        const reviewsCollection = db.collection("reviews");
        const requestedMealsCollection = db.collection("requested_meals");
        const paymentsCollection = db.collection("payments");
        const usersCollection = db.collection("users");
        const UpcomingMealCollection = db.collection("upcoming_meals");
        console.log("Database connected successfully");

        // -------------------- MEALS ROUTES --------------------

        app.post("/meals", async (req, res) => {
            const meal = req.body;
            meal.rating = 0;
            meal.likes = 0;
            meal.reviews_count = 0;
            meal.postTime = new Date();
            const result = await mealsCollection.insertOne(meal);
            res.send(result);
        });

        app.get("/meals", async (req, res) => {
            const meals = await mealsCollection.find().toArray();
            res.send(meals);
        });

        app.delete('/meals/:id', async (req, res) => {
                    try {
                        const id = req.params.id;
                        if (!ObjectId.isValid(id)) {
                            return res.status(400).json({ error: 'Invalid ID format' });
                        }
                        const result = await mealsCollection.deleteOne({ _id: new ObjectId(id) });
                        if (result.deletedCount === 0) {
                            return res.status(404).json({ message: 'No document found with that ID' });
                        }
                        res.json({ message: 'Query deleted successfully', result });
                    } catch (error) {
                        console.error('Delete error:', error);
                        res.status(500).json({ error: 'Internal server error' });
                    }
                });

        app.get("/meals/:id", async (req, res) => {
            const id = req.params.id;
            try {
                const meal = await mealsCollection.findOne({ _id: new ObjectId(id) });
                if (!meal) return res.status(404).send("Meal not found");
                res.send(meal);
            } catch (error) {
                console.error(error);
                res.status(500).send("Error fetching meal");
            }
        });

        app.patch("/meals/:id/like", async (req, res) => {
            const id = req.params.id;
            try {
                const result = await mealsCollection.updateOne(
                    { _id: new ObjectId(id) },
                    { $inc: { likes: 1 } }
                );
                if (result.modifiedCount === 0) {
                    return res.status(404).send("Meal not found");
                }
                res.send({ success: true, message: "Meal liked" });
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to like meal");
            }
        });


        

        // -------------------- REVIEWS ROUTES --------------------

        app.post("/reviews", async (req, res) => {
            const review = req.body;
            review.createdAt = new Date();
            try {
                const result = await reviewsCollection.insertOne(review);
                await mealsCollection.updateOne(
                    { _id: new ObjectId(review.mealId) },
                    { $inc: { reviews_count: 1 } }
                );
                res.status(201).send(review);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to post review");
            }
        });

        app.get("/reviews", async (req, res) => {
            const mealId = req.query.mealId;
            try {
                const reviews = await reviewsCollection
                    .find({ mealId })
                    .sort({ createdAt: -1 })
                    .toArray();
                res.send(reviews);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to fetch reviews");
            }
        });

        // POST: request a meal
        app.post("/requested-meals", async (req, res) => {
            const request = req.body;
            request.requestedAt = new Date();
            try {
                const result = await requestedMealsCollection.insertOne(request);
                res.status(201).send(result);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to request meal");
            }
        });

        // GET: all requested meals
        app.get("/requested-meals", async (req, res) => {
            try {
                const requestedMeals = await requestedMealsCollection.find().toArray();
                res.send(requestedMeals);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to fetch requested meals");
            }
        });

        // DELETE: cancel a requested meal by ID
        app.delete("/requested-meals/:id", async (req, res) => {
            const id = req.params.id;
            try {
                const result = await requestedMealsCollection.deleteOne({ _id: new ObjectId(id) });
                if (result.deletedCount === 0) {
                    return res.status(404).send({ success: false, message: "Request not found" });
                }
                res.send({ success: true });
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to cancel request");
            }
        });

        // Example: GET a user's requested meals (filter by userId or userEmail)
        app.get("/requested-meals/user/:userId", async (req, res) => {
            const userId = req.params.userId;
            try {
                const userRequested = await requestedMealsCollection.find({ userId }).toArray();
                res.send(userRequested);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to fetch user's requested meals");
            }
        });


        // -------------------- PAYMENTS ROUTES --------------------

        // Save payment (when buying a package)
        app.post("/payments", async (req, res) => {
            const payment = req.body; // {email, userId, package, amount, date}
            try {
                const result = await paymentsCollection.insertOne(payment);
                res.status(201).send(result);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to save payment");
            }
        });

        // Get payment history for a user (by email)
        app.get("/payments", async (req, res) => {
            const email = req.query.email;
            try {
                const payments = await paymentsCollection.find({ email }).sort({ date: -1 }).toArray();
                res.send(payments);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to fetch payments");
            }
        });

        app.post("/requested-meals", async (req, res) => {
            const { userEmail, userId } = req.body;
            try {
                // Check for payment record for this user
                const payment = await paymentsCollection.findOne({
                    $or: [
                        { email: userEmail },
                        { userId: userId }
                    ]
                });

                if (!payment) {
                    return res.status(403).send({ error: "You must buy a package before requesting meals." });
                }

                // Proceed to request meal
                const request = req.body;
                request.requestedAt = new Date();
                const result = await requestedMealsCollection.insertOne(request);
                res.status(201).send(result);
            } catch (error) {
                console.error(error);
                res.status(500).send("Failed to request meal");
            }
        });

        // -------------------- USER PACKAGE ROUTE --------------------

        // Update user package after payment
        app.patch("/:id/package", async (req, res) => {
            const userId = req.params.id;
            const { package: userPackage } = req.body;
            try {
                const result = await usersCollection.updateOne(
                    { _id: new ObjectId(userId) },
                    { $set: { package: userPackage } }
                );
                if (result.modifiedCount === 1) {
                    res.send({ success: true });
                } else {
                    res.status(404).send({ success: false, message: "User not found or package unchanged" });
                }
            } catch (error) {
                console.error(error);
                res.status(500).send({ success: false, message: "Failed to update user package" });
            }
        });

        // Get user by email (recommended: return array or null if not found)
        app.get("/", async (req, res) => {
            const email = req.query.email;
            if (!email) {
                return res.status(400).send({ success: false, message: "Email parameter is required" });
            }
            try {
                const user = await usersCollection.findOne({ email });
                if (user) {
                    res.send(user);
                } else {
                    res.status(404).send({ success: false, message: "User not found" });
                }
            } catch (error) {
                console.error(error);
                res.status(500).send({ success: false, message: "Failed to fetch user" });
            }
        });

        // Get all upcoming meals
        app.get('/upcoming-meals', async (req, res) => {
            try {
                const meals = await UpcomingMealCollection.find({ isUpcoming: true });
                res.json(meals);
            } catch (err) {
                res.status(500).json({ error: 'Server error' });
            }
        });

        // Like a meal
        app.patch('/upcoming-meals/:mealId/like', async (req, res) => {
            try {
                const { mealId } = req.params;
                const meal = await UpcomingMealCollection.findById(mealId);
                if (!meal) return res.status(404).json({ error: 'Meal not found' });
                meal.likes += 1;
                await meal.save();
                res.json({ success: true, likes: meal.likes });
            } catch (err) {
                res.status(500).json({ error: 'Server error' });
            }
        });

        // -------------------- DEFAULT ROUTE --------------------

        app.get('/', (req, res) => {
            res.send('Admin Dashboard API is running');
        });

    } catch (error) {
        console.error('Database connection failed:', error);
    }
}

run().catch(console.dir);

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});