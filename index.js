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
        const UpcomingMealCollection = db.collection("upcoming-meals");
        const ratingsCollection = db.collection("ratings"); // ⬅️ NEW COLLECTION

        console.log("Database connected successfully");

        // user
        app.get('/users', async (req, res) => {
            try {
                const users = await usersCollection.find().toArray();
                res.status(200).json(users);
            } catch (error) {
                console.error('Failed to fetch users:', error);
                res.status(500).json({ message: 'Internal Server Error' });
            }
        });


        app.post('/users', async (req, res) => {
            try {
                const user = req.body;

                // Basic input validation
                if (!user?.name || !user?.email) {
                    return res.status(400).json({ message: 'Name and email are required' });
                }

                // Check if the user already exists
                const existing = await usersCollection.findOne({ email: user.email });
                if (existing) {
                    return res.status(409).json({ message: 'User already exists' });
                }

                // Set default values (in case client doesn’t send them)
                user.role = user.role || 'user';
                user.badge = user.badge || 'Bronze';
                user.createdAt = new Date();

                const result = await usersCollection.insertOne(user);
                res.status(201).json({
                    message: 'User created successfully',
                    insertedId: result.insertedId,
                });
            } catch (error) {
                console.error('Error creating user:', error);
                res.status(500).json({ message: 'Server error. Could not create user.' });
            }
        });

        app.get('/users/role', async (req, res) => {
            const email = req.query.email;
            if (!email) return res.status(400).json({ message: 'Email is required' });

            const user = await usersCollection.findOne({ email });
            if (!user) return res.status(404).json({ message: 'User not found' });

            res.json({ role: user.role });
        });




        // app.post('/users', async (req, res) => {
        //     const user = req.body;
        //     if (user.email === 'mohammedamir5949@gmail.com') {
        //         user.role = 'admin';
        //     } else {
        //         user.role = 'user';
        //     }
        //     const existingUser = await usersCollection.findOne({ email: user.email });
        //     if (existingUser) {
        //         return res.status(409).json({ message: 'User already exists' });
        //     }
        //     const result = await usersCollection.insertOne(user);
        //     res.send(result);
        // });

        app.put('/user/admin/:id', async (req, res) => {
            const id = req.params.id;
            const result = await usersCollection.updateOne(
                { _id: new ObjectId(id) },
                { $set: { role: 'admin' } }
            );
            res.send(result);
        });

        app.get('/users/:email', async (req, res) => {
            const email = req.params.email;
            const user = await usersCollection.findOne({ email: email });
            res.send(user);
        });

        // Inside your server (e.g., server.js or users.routes.js)
        app.patch('/users/:email/make-admin', async (req, res) => {
            const email = req.params.email;
            try {
                const result = await usersCollection.updateOne(
                    { email },
                    { $set: { role: 'admin' } }
                );

                if (result.modifiedCount === 0) {
                    return res.status(404).json({ message: 'User not found or already admin' });
                }

                res.status(200).json({ message: 'User promoted to admin' });
            } catch (error) {
                console.error('Error making admin:', error);
                res.status(500).json({ message: 'Internal server error' });
            }
        });

        app.post('/users', async (req, res) => {
            const user = req.body;

            try {
                const existingUser = await usersCollection.findOne({ email: user.email });

                if (existingUser) {
                    return res.status(200).json({ message: 'User already exists' });
                }

                const result = await usersCollection.insertOne(user);
                res.status(201).json(result);
            } catch (error) {
                console.error('User insert failed', error);
                res.status(500).json({ message: 'Server error' });
            }
        });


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

        // app.get("/meals/:id", async (req, res) => {
        //     const id = req.params.id;
        //     console.log(id);

        //     try {
        //         const meal = await mealsCollection.findOne({ _id: new ObjectId(id) });
        //         console.log(meal);

        //         if (!meal) return res.status(404).send("Meal not found");

        //         res.send(meal);
        //     } catch (error) {
        //         res.status(500).send("Error fetching meal");
        //     }
        // });

        app.get('/meals/:id', async (req, res) => {
            const id = req.params.id;

            if (!ObjectId.isValid(id)) {
                return res.status(400).json({ error: 'Invalid meal ID' });
            }

            try {
                const meal = await mealsCollection.findOne({ _id: new ObjectId(id) });

                if (!meal) {
                    return res.status(404).json({ error: 'Meal not found' });
                }

                res.json(meal);
            } catch (error) {
                console.error('Error fetching meal:', error);
                res.status(500).json({ error: 'Internal Server Error' });
            }
        });

        app.put('/meals/:id', async (req, res) => {
            const { id } = req.params;
            const updateData = req.body;

            try {
                const filter = { _id: new ObjectId(id) };
                const updateDoc = {
                    $set: updateData
                };

                const result = await mealsCollection.updateOne(filter, updateDoc);

                if (result.matchedCount === 0) {
                    return res.status(404).json({ message: 'Meal not found' });
                }

                res.status(200).json({
                    message: 'Meal updated successfully',
                    modifiedCount: result.modifiedCount
                });
            } catch (error) {
                console.error('Failed to update meal:', error);
                res.status(500).json({ message: 'Internal Server Error' });
            }
        });



        app.delete('/meals/:id', async (req, res) => {
            const id = req.params.id;
            if (!ObjectId.isValid(id)) {
                return res.status(400).json({ error: 'Invalid ID format' });
            }
            const result = await mealsCollection.deleteOne({ _id: new ObjectId(id) });
            if (result.deletedCount === 0) {
                return res.status(404).json({ message: 'No document found with that ID' });
            }
            res.json({ message: 'Query deleted successfully', result });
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
            } catch {
                res.status(500).send("Failed to like meal");
            }
        });

        // ⭐️ NEW: Rate a Meal
        app.post("/meals/:id/rate", async (req, res) => {
            const mealId = req.params.id;
            const { userId, rating } = req.body;

            if (!userId || typeof rating !== "number" || rating < 1 || rating > 5) {
                return res.status(400).send({ error: "Invalid rating or user ID" });
            }

            try {
                const existing = await ratingsCollection.findOne({ mealId, userId });
                if (existing) {
                    return res.status(409).send({ error: "You have already rated this meal" });
                }

                await ratingsCollection.insertOne({ mealId, userId, rating });

                const ratings = await ratingsCollection.find({ mealId }).toArray();
                const total = ratings.reduce((sum, r) => sum + r.rating, 0);
                const average = parseFloat((total / ratings.length).toFixed(2));

                await mealsCollection.updateOne(
                    { _id: new ObjectId(mealId) },
                    { $set: { rating: average } }
                );

                res.send({ success: true, newAverage: average });
            } catch (err) {
                console.error(err);
                res.status(500).send({ error: "Failed to rate meal" });
            }
        });

        // ⭐️ Optional: Get all ratings for a meal
        app.get("/meals/:id/ratings", async (req, res) => {
            const mealId = req.params.id;
            try {
                const ratings = await ratingsCollection.find({ mealId }).toArray();
                res.send(ratings);
            } catch {
                res.status(500).send({ error: "Failed to fetch ratings" });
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
            } catch {
                res.status(500).send("Failed to post review");
            }
        });

        app.get('/reviews', async (req, res) => {
            try {
                const { mealId } = req.query;

                const filter = mealId ? { mealId: mealId } : {};

                const reviews = await reviewsCollection.find(filter).toArray();

                res.status(200).json(reviews);
            } catch (error) {
                console.error('Failed to fetch reviews:', error);
                res.status(500).json({ message: 'Internal Server Error' });
            }
        });


        app.delete('/reviews/:id', async (req, res) => {
            const id = req.params.id;
            // const email = req.query.email;

            // if (!email) {
            //     return res.status(400).json({ message: 'Email is required' });
            // }

            try {
                const query = { _id: new ObjectId(id) }; // Match both ID and email for security
                const result = await reviewsCollection.deleteOne(query);

                if (result.deletedCount === 0) {
                    return res.status(404).json({ message: 'Review not found or not authorized' });
                }

                res.json({ message: 'Review deleted successfully' });
            } catch (error) {
                console.error('Delete review error:', error);
                res.status(500).json({ message: 'Server error while deleting review' });
            }
        });

        app.put('/reviews/:id', async (req, res) => {
            const { id } = req.params;
            const { review, rating } = req.body;

            try {
                const result = await reviewsCollection.updateOne(
                    { _id: new ObjectId(id) },
                    { $set: { review, rating } }
                );

                if (result.matchedCount === 0) {
                    return res.status(404).send({ message: 'Review not found' });
                }

                res.send({ message: 'Review updated successfully' });
            } catch (err) {
                res.status(500).send({ message: 'Error updating review', error: err.message });
            }
        });


        // -------------------- REQUESTED MEALS ROUTES --------------------

        app.post("/requested-meals", async (req, res) => {
            const { userEmail, userId } = req.body;
            try {
                const payment = await paymentsCollection.findOne({
                    $or: [{ email: userEmail }, { userId }]
                });
                if (!payment) {
                    return res.status(403).send({ error: "You must buy a package before requesting meals." });
                }
                const request = req.body;
                request.requestedAt = new Date();
                request.status = 'requested';
                const result = await requestedMealsCollection.insertOne(request);
                res.status(201).send(result);
            } catch {
                res.status(500).send("Failed to request meal");
            }
        });

        app.get("/requested-meals", async (req, res) => {
            try {
                const requestedMeals = await requestedMealsCollection.find().toArray();
                res.send(requestedMeals);
            } catch {
                res.status(500).send("Failed to fetch requested meals");
            }
        });

        app.delete("/requested-meals/:id", async (req, res) => {
            const id = req.params.id;
            try {
                const result = await requestedMealsCollection.deleteOne({ _id: new ObjectId(id) });
                if (result.deletedCount === 0) {
                    return res.status(404).send({ success: false, message: "Request not found" });
                }
                res.send({ success: true });
            } catch {
                res.status(500).send("Failed to cancel request");
            }
        });

        app.get("/requested-meals/user/:userId", async (req, res) => {
            const userId = req.params.userId;
            try {
                const userRequested = await requestedMealsCollection.find({ userId }).toArray();
                res.send(userRequested);
            } catch {
                res.status(500).send("Failed to fetch user's requested meals");
            }
        });

        // -------------------- SERVE MEALS ROUTES --------------------

        app.get('/serve-meals', async (req, res) => {
            const search = req.query.search || '';
            try {
                const query = {
                    $or: [
                        { userName: { $regex: search, $options: 'i' } },
                        { userEmail: { $regex: search, $options: 'i' } }
                    ]
                };
                const meals = await requestedMealsCollection.find(query).sort({ requestedAt: -1 }).toArray();
                res.send(meals);
            } catch {
                res.status(500).send("Failed to fetch requested meals");
            }
        });

        app.patch('/serve-meals/:id', async (req, res) => {
            const id = req.params.id;
            try {
                const result = await requestedMealsCollection.updateOne(
                    { _id: new ObjectId(id) },
                    { $set: { status: 'delivered' } }
                );
                if (result.modifiedCount === 1) {
                    res.send({ success: true });
                } else {
                    res.status(404).send({ success: false, message: "Request not found" });
                }
            } catch {
                res.status(500).send("Failed to update meal status");
            }
        });

        // -------------------- PAYMENTS ROUTES --------------------

        app.post("/payments", async (req, res) => {
            const payment = req.body;
            try {
                const result = await paymentsCollection.insertOne(payment);
                res.status(201).send(result);
            } catch {
                res.status(500).send("Failed to save payment");
            }
        });

        app.get("/payments", async (req, res) => {
            const email = req.query.email;
            try {
                const payments = await paymentsCollection.find({ email }).sort({ date: -1 }).toArray();
                res.send(payments);
            } catch {
                res.status(500).send("Failed to fetch payments");
            }
        });

        // -------------------- USER PACKAGE ROUTES --------------------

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
            } catch {
                res.status(500).send({ success: false, message: "Failed to update user package" });
            }
        });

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
            } catch {
                res.status(500).send({ success: false, message: "Failed to fetch user" });
            }
        });

        // -------------------- UPCOMING MEALS ROUTES --------------------

        app.get('/upcoming-meals', async (req, res) => {
            console.log("work");

            try {
                const meals = await UpcomingMealCollection.find().toArray();
                res.json(meals);
            } catch {
                res.status(500).json({ error: 'Server error' });
            }
        });

        app.patch('/upcoming-meals/:mealId/like', async (req, res) => {
            try {
                const mealId = req.params.mealId;
                const result = await UpcomingMealCollection.updateOne(
                    { _id: new ObjectId(mealId) },
                    { $inc: { likes: 1 } }
                );
                if (result.modifiedCount === 0) {
                    return res.status(404).json({ error: 'Meal not found' });
                }
                res.json({ success: true });
            } catch {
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
