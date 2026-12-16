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

    function renameList(listId, newName) {
        const trimmed = newName.trim();
        if (!trimmed) return;

        setLists((prev) =>
            prev.map((list) =>
                list.id === listId ? { ...list, name: trimmed } : list,
            ),
        );
    }

    function deleteList(listId) {
        setLists((prev) => prev.filter((list) => list.id !== listId));
    }

    function reorderLists(sourceListId, targetListId) {
        if (!sourceListId || !targetListId || sourceListId === targetListId) {
            return;
        }

        setLists((prev) => {
            const fromIndex = prev.findIndex((l) => l.id === sourceListId);
            const toIndex = prev.findIndex((l) => l.id === targetListId);
            if (fromIndex === -1 || toIndex === -1) return prev;

            const next = [...prev];
            const [moved] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, moved);
            return next;
        });
    }

    function moveMovieInLists(
        sourceListId,
        draggedMovieId,
        targetListId,
        targetMovieId = null,
    ) {
        if (!sourceListId || !targetListId) return;
        if (sourceListId === targetListId && draggedMovieId === targetMovieId) {
            return;
        }

        setLists((prev) => {
            const sourceList = prev.find((l) => l.id === sourceListId);
            if (!sourceList) return prev;

            const draggedMovie = sourceList.movies.find(
                (m) => m.id === draggedMovieId,
            );
            if (!draggedMovie) return prev;

            if (sourceListId === targetListId) {
                return prev.map((list) => {
                    if (list.id !== sourceListId) return list;

                    const movies = [...list.movies];
                    const fromIdx = movies.findIndex(
                        (m) => m.id === draggedMovieId,
                    );
                    if (fromIdx === -1) return list;

                    const [moved] = movies.splice(fromIdx, 1);
                    if (targetMovieId == null) {
                        movies.push(moved);
                    } else {
                        const toIdx = movies.findIndex(
                            (m) => m.id === targetMovieId,
                        );
                        if (toIdx === -1) {
                            movies.push(moved);
                        } else {
                            movies.splice(toIdx, 0, moved);
                        }
                    }

                    return { ...list, movies };
                });
            }

            return prev.map((list) => {
                if (list.id === sourceListId) {
                    return {
                        ...list,
                        movies: list.movies.filter(
                            (m) => m.id !== draggedMovieId,
                        ),
                    };
                }

                if (list.id === targetListId) {
                    const withoutDup = list.movies.filter(
                        (m) => m.id !== draggedMovieId,
                    );
                    if (targetMovieId == null) {
                        return { ...list, movies: [...withoutDup, draggedMovie] };
                    }
                    const toIdx = withoutDup.findIndex(
                        (m) => m.id === targetMovieId,
                    );
                    if (toIdx === -1) {
                        return { ...list, movies: [...withoutDup, draggedMovie] };
                    }
                    const nextMovies = [...withoutDup];
                    nextMovies.splice(toIdx, 0, draggedMovie);
                    return { ...list, movies: nextMovies };
                }

                return list;
            });
        });
    }

    return {
        lists,
        createList,
        renameList,
        toggleMovieInList,
        deleteList,
        reorderLists,
        moveMovieInLists,
    };

}