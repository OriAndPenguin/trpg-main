const express = require('express');
const passport = require('../config/passport');

const router = express.Router();

router.get('/api/user', (req, res) => res.json(req.user || null));

router.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/' }),
    (req, res) => res.redirect('/')
);

router.get('/auth/logout', (req, res) => {
    req.logout(() => res.redirect('/'));
});

module.exports = router;
