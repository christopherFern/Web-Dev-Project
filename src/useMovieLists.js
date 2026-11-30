import { useEffect, useState } from "react";

const STORAGE_KEY = "movievault-lists";

const DEFAULT_LISTS = [
    { id: "watch-later", name: "Watch Later", movies: [] },
    { id: "favourites", name: "Favourites", movies: [] },
];

function loadInitialLists() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_LISTS;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : DEFAULT_LISTS;
    } catch {
        return DEFAULT_LISTS;
    }
}

export default function useMovieLists() {
    const [lists, setLists] = useState(loadInitialLists);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(lists));
        } catch {
            // Ignore storage quota errors
        }
    }, [lists]);

    function createList(name, initialMovie = null) {
        const trimmed = name.trim();
        if (!trimmed) return null;

        const newList = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: trimmed,
            movies: initialMovie
                ? [
                    {
                        id: initialMovie.id,
                        title: initialMovie.title,
                        poster_path: initialMovie.poster_path,
                    },
                ]
                : [],
        };

        setLists((prev) => [...prev, newList]);
        return newList.id;
    }

    function toggleMovieInList(listId, movie) {
        setLists((prev) =>
            prev.map((list) => {
                if (list.id !== listId) return list;
                const exists = list.movies.some((m) => m.id === movie.id);
                return {
                    ...list,
                    movies: exists
                        ? list.movies.filter((m) => m.id !== movie.id)
                        : [
                            ...list.movies,
                            {
                                id: movie.id,
                                title: movie.title,
                                poster_path: movie.poster_path,
                            },
                        ],
                };
            }),
        );
    }

    function deleteList(listId) {
        setLists((prev) => prev.filter((list) => list.id !== listId));
    }

    return { lists, createList, toggleMovieInList, deleteList };
}